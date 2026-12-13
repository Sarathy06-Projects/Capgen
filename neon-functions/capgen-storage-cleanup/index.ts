import { createHash } from "node:crypto";
import {
  DeleteObjectCommand,
  HeadObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { attachDatabasePool } from "@neon/functions";
import { parseTriggerDelivery } from "@neon/functions/triggers";
import { Pool } from "pg";
import {
  getAssetExpiresAt,
  getSafeStorageErrorCode,
  isCapGenTemporaryObjectKey,
  isObjectNewerThanAsset,
  isTransientStorageError,
  STALE_CLAIM_MS,
  STORAGE_CLEANUP_BATCH_SIZE,
  TEMP_ASSET_RETENTION_MS,
} from "../../src/lib/storage-cleanup-policy";

const databaseUrl = process.env.DATABASE_URL;
const storageEndpoint = process.env.AWS_ENDPOINT_URL_S3;
const storageAccessKey = process.env.AWS_ACCESS_KEY_ID;
const storageSecretKey = process.env.AWS_SECRET_ACCESS_KEY;
const bucket = process.env.CAPGEN_STORAGE_BUCKET;

if (!databaseUrl) throw new Error("DATABASE_URL is required");
if (!storageEndpoint || !storageAccessKey || !storageSecretKey) {
  throw new Error("Neon Object Storage credentials are required");
}
if (!bucket) throw new Error("CAPGEN_STORAGE_BUCKET is required");

const databaseUrlObject = new URL(databaseUrl);
if (databaseUrlObject.searchParams.get("sslmode") === "require") {
  databaseUrlObject.searchParams.set("sslmode", "verify-full");
}

const pool = new Pool({ connectionString: databaseUrlObject.toString(), max: 3 });
attachDatabasePool(pool);

const storage = new S3Client({
  region: process.env.AWS_REGION || "us-east-2",
  endpoint: storageEndpoint,
  forcePathStyle: true,
  credentials: {
    accessKeyId: storageAccessKey,
    secretAccessKey: storageSecretKey,
  },
  maxAttempts: 3,
});

const REFERENCE_CTE = `
  refs AS (
    SELECT
      a."r2Key" AS storage_key,
      a."projectId" AS project_id,
      a."createdAt" AS asset_created_at,
      a."sizeBytes" AS size_bytes,
      a."isPermanent" AS is_permanent
    FROM "media_assets" a
    WHERE a."deletedAt" IS NULL

    UNION ALL

    SELECT p."originalVideoKey", p.id, p."createdAt",
      COALESCE(p."fileSize", 0), FALSE
    FROM "projects" p
    WHERE p."originalVideoKey" IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM "media_assets" a
        WHERE a."r2Key" = p."originalVideoKey" AND a."deletedAt" IS NULL
      )

    UNION ALL

    SELECT p."thumbnailKey", p.id, p."updatedAt", 0, FALSE
    FROM "projects" p
    WHERE p."thumbnailKey" IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM "media_assets" a
        WHERE a."r2Key" = p."thumbnailKey" AND a."deletedAt" IS NULL
      )

    UNION ALL

    SELECT p."audioKey", p.id, p."updatedAt", 0, FALSE
    FROM "projects" p
    WHERE p."audioKey" IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM "media_assets" a
        WHERE a."r2Key" = p."audioKey" AND a."deletedAt" IS NULL
      )

    UNION ALL

    SELECT r."outputKey", r."projectId", COALESCE(r."completedAt", r."createdAt"),
      COALESCE(r."outputSizeBytes", 0), FALSE
    FROM "render_jobs" r
    WHERE r."outputKey" IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM "media_assets" a
        WHERE a."r2Key" = r."outputKey" AND a."deletedAt" IS NULL
      )

    UNION ALL

    SELECT e."r2Key", e."projectId", e."createdAt", COALESCE(e."sizeBytes", 0), FALSE
    FROM "exports" e
    WHERE e."r2Key" IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM "media_assets" a
        WHERE a."r2Key" = e."r2Key" AND a."deletedAt" IS NULL
      )
  )
`;

const ACTIVE_PROJECT_STATES = `
  p.status IN ('extracting_audio', 'transcribing', 'generating_captions', 'rendering')
  OR EXISTS (
    SELECT 1 FROM "transcription_jobs" tj
    WHERE tj."projectId" = p.id AND tj.status IN ('pending', 'running')
  )
  OR EXISTS (
    SELECT 1 FROM "render_jobs" rj
    WHERE rj."projectId" = p.id AND rj.status IN ('pending', 'running')
  )
`;

type ClaimedAsset = {
  id: string;
  storageKey: string;
  assetCreatedAt: Date;
  sizeBytes: string;
  cleanupAttempts: number;
};

type CleanupStats = {
  totalExpiredAssetsFound: number;
  successfullyDeleted: number;
  alreadyMissing: number;
  failedDeletions: number;
  assetsSkippedBecauseProcessing: number;
  staleProcessingJobsFlagged: number;
  bytesReclaimed: number;
  executionDurationMs: number;
};

function log(event: string, fields: Record<string, unknown> = {}) {
  console.log(JSON.stringify({ event, ...fields }));
}

function storageKeyHash(key: string): string {
  return createHash("sha256").update(key).digest("hex").slice(0, 16);
}

function isMissingObject(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const value = error as {
    name?: string;
    Code?: string;
    code?: string;
    $metadata?: { httpStatusCode?: number };
  };
  return (
    value.$metadata?.httpStatusCode === 404 ||
    ["NotFound", "NoSuchKey", "NotFoundException"].includes(
      value.Code ?? value.code ?? value.name ?? ""
    )
  );
}

async function deleteWithRetry(storageKey: string): Promise<void> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await storage.send(
        new DeleteObjectCommand({ Bucket: bucket, Key: storageKey })
      );
      return;
    } catch (error) {
      if (isMissingObject(error)) return;
      lastError = error;
      if (!isTransientStorageError(error) || attempt === 2) break;
      await new Promise((resolve) => setTimeout(resolve, 250 * 2 ** attempt));
    }
  }
  throw lastError;
}

async function discoverExpiredAssets(): Promise<number> {
  const query = `
    WITH ${REFERENCE_CTE}, grouped AS (
      SELECT r.storage_key, MAX(r.asset_created_at) AS asset_created_at,
        MAX(r.size_bytes) AS size_bytes
      FROM refs r
      WHERE r.storage_key ~ '^users/[^/]+/projects/[^/]+/(original|audio|thumbnails|exports)/[^/]+$'
      GROUP BY r.storage_key
      HAVING BOOL_AND(NOT r.is_permanent)
        AND MAX(r.asset_created_at) <= (NOW() AT TIME ZONE 'UTC') - (${TEMP_ASSET_RETENTION_MS} * INTERVAL '1 millisecond')
        AND NOT EXISTS (
          SELECT 1 FROM refs active_ref
          JOIN "projects" p ON p.id = active_ref.project_id
          WHERE active_ref.storage_key = r.storage_key
            AND (${ACTIVE_PROJECT_STATES})
        )
    )
    INSERT INTO "storage_cleanups" (
      id, "storageKey", "assetCreatedAt", "expiresAt", "sizeBytes",
      "cleanupStatus", "cleanupAttempts", "createdAt", "updatedAt"
    )
    SELECT gen_random_uuid()::text, storage_key,
      asset_created_at AT TIME ZONE 'UTC',
      (asset_created_at AT TIME ZONE 'UTC') + (${TEMP_ASSET_RETENTION_MS} * INTERVAL '1 millisecond'), size_bytes,
      'PENDING'::"StorageCleanupStatus", 0, NOW(), NOW()
    FROM grouped
    ON CONFLICT ("storageKey") DO UPDATE SET
      "assetCreatedAt" = GREATEST("storage_cleanups"."assetCreatedAt", EXCLUDED."assetCreatedAt"),
      "expiresAt" = GREATEST("storage_cleanups"."expiresAt", EXCLUDED."expiresAt"),
      "sizeBytes" = GREATEST("storage_cleanups"."sizeBytes", EXCLUDED."sizeBytes"),
      "updatedAt" = NOW()
    WHERE "storage_cleanups"."cleanupStatus" IN ('PENDING', 'FAILED')
  `;
  const result = await pool.query(query);
  return result.rowCount ?? 0;
}

async function countSkippedProcessing(): Promise<number> {
  const result = await pool.query(
    `WITH ${REFERENCE_CTE}
     SELECT COUNT(DISTINCT r.storage_key)::int AS count
     FROM refs r
     JOIN "projects" p ON p.id = r.project_id
     WHERE r.storage_key ~ '^users/[^/]+/projects/[^/]+/(original|audio|thumbnails|exports)/[^/]+$'
       AND NOT r.is_permanent
       AND r.asset_created_at <= (NOW() AT TIME ZONE 'UTC') - (${TEMP_ASSET_RETENTION_MS} * INTERVAL '1 millisecond')
       AND (${ACTIVE_PROJECT_STATES})`
  );
  return Number(result.rows[0]?.count ?? 0);
}

async function countExpiredAssetsFound(): Promise<number> {
  const result = await pool.query(
    `WITH ${REFERENCE_CTE}
     SELECT COUNT(*)::int AS count FROM (
       SELECT r.storage_key
       FROM refs r
       WHERE r.storage_key ~ '^users/[^/]+/projects/[^/]+/(original|audio|thumbnails|exports)/[^/]+$'
       GROUP BY r.storage_key
       HAVING BOOL_AND(NOT r.is_permanent)
         AND MAX(r.asset_created_at) <= (NOW() AT TIME ZONE 'UTC') - (${TEMP_ASSET_RETENTION_MS} * INTERVAL '1 millisecond')
     ) expired`
  );
  return Number(result.rows[0]?.count ?? 0);
}

async function countStaleJobs(): Promise<number> {
  const result = await pool.query(
    `SELECT COUNT(*)::int AS count FROM (
       SELECT id FROM "transcription_jobs"
       WHERE status = 'running'
         AND COALESCE("lockedAt", "createdAt") < (NOW() AT TIME ZONE 'UTC') - INTERVAL '30 minutes'
       UNION ALL
       SELECT id FROM "render_jobs"
       WHERE status = 'running'
         AND COALESCE("lockedAt", "createdAt") < (NOW() AT TIME ZONE 'UTC') - INTERVAL '30 minutes'
     ) stale`
  );
  return Number(result.rows[0]?.count ?? 0);
}

async function claimExpiredAssets(): Promise<ClaimedAsset[]> {
  const result = await pool.query<ClaimedAsset>(
    `WITH ${REFERENCE_CTE}, claimable AS (
       SELECT c.id
       FROM "storage_cleanups" c
       WHERE c."expiresAt" <= NOW()
         AND (
           c."cleanupStatus" IN ('PENDING', 'FAILED')
           OR (c."cleanupStatus" = 'PROCESSING'
               AND c."claimedAt" < NOW() - ($2::int * INTERVAL '1 millisecond'))
         )
         AND EXISTS (
           SELECT 1 FROM refs r WHERE r.storage_key = c."storageKey"
         )
         AND NOT EXISTS (
           SELECT 1 FROM refs r
           WHERE r.storage_key = c."storageKey"
             AND (r.is_permanent OR r.asset_created_at > (NOW() AT TIME ZONE 'UTC') - (${TEMP_ASSET_RETENTION_MS} * INTERVAL '1 millisecond'))
         )
         AND NOT EXISTS (
           SELECT 1 FROM refs r
           JOIN "projects" p ON p.id = r.project_id
           WHERE r.storage_key = c."storageKey"
             AND (r.is_permanent OR (${ACTIVE_PROJECT_STATES}))
         )
       ORDER BY c."expiresAt" ASC
       FOR UPDATE OF c SKIP LOCKED
       LIMIT $1
     )
     UPDATE "storage_cleanups" c
     SET "cleanupStatus" = 'PROCESSING', "claimedAt" = NOW(),
         "cleanupAttempts" = c."cleanupAttempts" + 1,
         "lastCleanupError" = NULL, "updatedAt" = NOW()
     FROM claimable
     WHERE c.id = claimable.id
     RETURNING c.id, c."storageKey" AS "storageKey",
       c."assetCreatedAt" AS "assetCreatedAt",
       c."sizeBytes"::text AS "sizeBytes",
       c."cleanupAttempts" AS "cleanupAttempts"`,
    [STORAGE_CLEANUP_BATCH_SIZE, STALE_CLAIM_MS]
  );
  return result.rows;
}

async function markAssetDeleted(asset: ClaimedAsset): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      `UPDATE "media_assets" SET "deletedAt" = COALESCE("deletedAt", NOW())
       WHERE "r2Key" = $1 AND "isPermanent" = FALSE`,
      [asset.storageKey]
    );
    await client.query(
      `UPDATE "projects" SET "originalVideoKey" = NULL, "fileSize" = 0
       WHERE "originalVideoKey" = $1`,
      [asset.storageKey]
    );
    await client.query(
      `UPDATE "projects" SET "thumbnailKey" = NULL WHERE "thumbnailKey" = $1`,
      [asset.storageKey]
    );
    await client.query(
      `UPDATE "projects" SET "audioKey" = NULL WHERE "audioKey" = $1`,
      [asset.storageKey]
    );
    await client.query(
      `UPDATE "render_jobs" SET "outputKey" = NULL, "outputSizeBytes" = NULL
       WHERE "outputKey" = $1`,
      [asset.storageKey]
    );
    await client.query(
      `UPDATE "exports" SET "r2Key" = NULL, "sizeBytes" = NULL WHERE "r2Key" = $1`,
      [asset.storageKey]
    );
    await client.query(
      `UPDATE "storage_cleanups"
       SET "cleanupStatus" = 'DELETED', "deletedAt" = NOW(), "claimedAt" = NULL,
           "lastCleanupError" = NULL, "updatedAt" = NOW()
       WHERE id = $1 AND "cleanupStatus" = 'PROCESSING'`,
      [asset.id]
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function recordFailure(asset: ClaimedAsset, error: unknown): Promise<void> {
  const code = getSafeStorageErrorCode(error);
  await pool.query(
    `UPDATE "storage_cleanups"
     SET "cleanupStatus" = 'FAILED', "claimedAt" = NULL,
         "lastCleanupError" = $2, "updatedAt" = NOW()
     WHERE id = $1`,
    [asset.id, code]
  );
  log("storage_cleanup_delete_failed", {
    assetId: asset.id,
    storageKeyHash: storageKeyHash(asset.storageKey),
    errorCode: code,
    attempts: asset.cleanupAttempts,
  });
}

async function deferReplacedObject(
  asset: ClaimedAsset,
  lastModified: Date | undefined,
  sizeBytes: number | undefined
): Promise<void> {
  const renewedAt =
    lastModified && lastModified > asset.assetCreatedAt
      ? lastModified
      : new Date();
  await pool.query(
    `UPDATE "storage_cleanups"
     SET "assetCreatedAt" = $2::timestamptz,
         "expiresAt" = $2::timestamptz + (${TEMP_ASSET_RETENTION_MS} * INTERVAL '1 millisecond'),
         "sizeBytes" = COALESCE($3::bigint, "sizeBytes"),
         "cleanupStatus" = 'PENDING', "claimedAt" = NULL,
         "lastCleanupError" = 'OBJECT_REPLACED', "updatedAt" = NOW()
     WHERE id = $1`,
    [asset.id, renewedAt, sizeBytes ?? null]
  );
  log("storage_cleanup_object_replaced_deferred", {
    assetId: asset.id,
    storageKeyHash: storageKeyHash(asset.storageKey),
    expiresAt: getAssetExpiresAt(renewedAt).toISOString(),
  });
}

async function sendRepeatedFailureAlert(failed: number): Promise<void> {
  const alertWebhook = process.env.CAPGEN_CLEANUP_ALERT_WEBHOOK;
  if (!alertWebhook) {
    log("storage_cleanup_repeated_failures_alert_unconfigured", { failed });
    return;
  }
  try {
    const response = await fetch(alertWebhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event: "capgen_storage_cleanup_repeated_failures",
        failedAssets: failed,
        occurredAt: new Date().toISOString(),
      }),
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) throw new Error(`HTTP_${response.status}`);
    log("storage_cleanup_alert_sent", { failed });
  } catch (error) {
    log("storage_cleanup_alert_send_failed", {
      failed,
      errorCode: getSafeStorageErrorCode(error),
    });
  }
}

async function runCleanup(): Promise<CleanupStats> {
  const startedAt = Date.now();
  const stats: CleanupStats = {
    totalExpiredAssetsFound: 0,
    successfullyDeleted: 0,
    alreadyMissing: 0,
    failedDeletions: 0,
    assetsSkippedBecauseProcessing: 0,
    staleProcessingJobsFlagged: 0,
    bytesReclaimed: 0,
    executionDurationMs: 0,
  };

  const discovered = await discoverExpiredAssets();
  const [expiredAssetsFound, skippedProcessing, staleJobs] = await Promise.all([
    countExpiredAssetsFound(),
    countSkippedProcessing(),
    countStaleJobs(),
  ]);
  const assets = await claimExpiredAssets();
  stats.totalExpiredAssetsFound = expiredAssetsFound;
  stats.assetsSkippedBecauseProcessing = skippedProcessing;
  stats.staleProcessingJobsFlagged = staleJobs;
  log("storage_cleanup_candidates_discovered", { discovered });

  if (staleJobs > 0) {
    console.error(
      JSON.stringify({ event: "storage_cleanup_stale_processing_jobs", count: staleJobs })
    );
  }

  let repeatedFailures = 0;
  for (const asset of assets) {
    if (!isCapGenTemporaryObjectKey(asset.storageKey)) {
      stats.failedDeletions++;
      await recordFailure(asset, new Error("UNSAFE_STORAGE_KEY"));
      continue;
    }

    let stage = "head_object";
    try {
      let head;
      try {
        head = await storage.send(
          new HeadObjectCommand({ Bucket: bucket, Key: asset.storageKey })
        );
      } catch (error) {
        if (isMissingObject(error)) {
          await markAssetDeleted(asset);
          stats.alreadyMissing++;
          continue;
        }
        throw error;
      }

      if (
        isObjectNewerThanAsset({
          lastModified: head.LastModified,
          assetCreatedAt: asset.assetCreatedAt,
          objectSize: head.ContentLength,
          recordedSize: BigInt(asset.sizeBytes),
        })
      ) {
        stage = "defer_replaced_object";
        await deferReplacedObject(
          asset,
          head.LastModified,
          head.ContentLength
        );
        continue;
      }

      stage = "delete_object";
      await deleteWithRetry(asset.storageKey);
      stage = "mark_database_deleted";
      await markAssetDeleted(asset);
      stats.successfullyDeleted++;
      stats.bytesReclaimed += head.ContentLength ?? Number(asset.sizeBytes);
      log("storage_cleanup_asset_deleted", {
        assetId: asset.id,
        storageKeyHash: storageKeyHash(asset.storageKey),
        bytes: head.ContentLength ?? Number(asset.sizeBytes),
      });
    } catch (error) {
      stats.failedDeletions++;
      if (
        asset.cleanupAttempts === 3 ||
        (asset.cleanupAttempts > 3 && asset.cleanupAttempts % 10 === 0)
      ) {
        repeatedFailures++;
      }
      log("storage_cleanup_asset_processing_failed", {
        assetId: asset.id,
        storageKeyHash: storageKeyHash(asset.storageKey),
        stage,
        errorCode: getSafeStorageErrorCode(error),
      });
      await recordFailure(asset, error);
    }
  }

  stats.executionDurationMs = Date.now() - startedAt;
  if (stats.failedDeletions > 0) {
    console.error(JSON.stringify({ event: "storage_cleanup_run_failures", ...stats }));
  }
  if (repeatedFailures > 0) await sendRepeatedFailureAlert(repeatedFailures);
  log("storage_cleanup_run_complete", stats);
  return stats;
}

const cleanupFunction = {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== "POST" || new URL(request.url).pathname !== "/cleanup") {
      return new Response("Not found", { status: 404 });
    }

    const parsed = await parseTriggerDelivery(request);
    if (!parsed.ok) {
      return new Response(parsed.error, {
        status: parsed.error === "invalid_body" ? 400 : 401,
      });
    }
    if (parsed.invocation.type !== "schedule") {
      return new Response("Schedule trigger required", { status: 400 });
    }

    try {
      return Response.json(await runCleanup());
    } catch (error) {
      console.error(
        JSON.stringify({
          event: "storage_cleanup_run_failed",
          errorCode: getSafeStorageErrorCode(error),
        })
      );
      return Response.json({ error: "Cleanup run failed" }, { status: 500 });
    }
  },
};

export default cleanupFunction;
