import {
  DeleteObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { createServer, type Server } from "node:http";
import { prisma } from "../src/lib/db";

const branch = process.env.NEON_BRANCH;
if (!branch?.startsWith("storage-cleanup-test-")) {
  throw new Error("Refusing cleanup fixtures outside the isolated test branch.");
}

const bucket = process.env.CAPGEN_STORAGE_BUCKET ?? "uploads";
const stamp = `cleanup-verification-${Date.now()}`;
const userId = `cleanup_test_${process.env.NEON_BRANCH_ID?.slice(-8) ?? "branch"}`;
const email = `${userId}@example.invalid`;
const size = Buffer.byteLength("cleanup-test-object");
const now = new Date();
const old = new Date(now.getTime() - 7 * 60 * 60 * 1000);
const recent = new Date(now.getTime() - 60 * 60 * 1000);

let storage: S3Client | null = null;

function createStorage(endpoint = process.env.AWS_ENDPOINT_URL_S3) {
  if (!endpoint) throw new Error("S3 endpoint unavailable for test");
  storage = new S3Client({
    region: process.env.AWS_REGION ?? "us-east-2",
    endpoint,
    forcePathStyle: true,
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID ?? "",
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY ?? "",
    },
  });
}

function key(project: string, folder: "original" | "exports", name: string) {
  return `users/${userId}/projects/${project}/${folder}/${stamp}-${name}`;
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

async function objectExists(storageKey: string): Promise<boolean> {
  try {
    await storage!.send(new HeadObjectCommand({ Bucket: bucket, Key: storageKey }));
    return true;
  } catch (error) {
    const value = error as { $metadata?: { httpStatusCode?: number } };
    if (value.$metadata?.httpStatusCode === 404) return false;
    throw error;
  }
}

async function put(storageKey: string) {
  await storage!.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: storageKey,
      Body: Buffer.from("cleanup-test-object"),
      ContentType: "application/octet-stream",
    })
  );
}

async function seed() {
  await prisma.storageCleanup.deleteMany({
    where: {
      storageKey: { contains: `users/${userId}/projects/cleanup-verification-` },
    },
  });
  await prisma.user.deleteMany({ where: { id: userId } });
  await prisma.user.upsert({
    where: { id: userId },
    create: { id: userId, email },
    update: {},
  });

  const fixtures = [
    { name: "expired", status: "completed" as const, createdAt: old, permanent: false },
    { name: "recent", status: "completed" as const, createdAt: recent, permanent: false },
    { name: "processing", status: "transcribing" as const, createdAt: old, permanent: false },
    { name: "permanent", status: "completed" as const, createdAt: old, permanent: true },
    { name: "missing", status: "completed" as const, createdAt: old, permanent: false },
    { name: "retry", status: "completed" as const, createdAt: old, permanent: false },
    { name: "replaced", status: "completed" as const, createdAt: old, permanent: false },
    { name: "rendered", status: "completed" as const, createdAt: old, permanent: false },
  ];

  for (const fixture of fixtures) {
    const projectId = `${stamp}-${fixture.name}`;
    const isRendered = fixture.name === "rendered";
    const storageKey = key(
      projectId,
      isRendered ? "exports" : "original",
      `${fixture.name}.bin`
    );
    await prisma.project.upsert({
      where: { id: projectId },
      create: {
        id: projectId,
        userId,
        title: `Cleanup ${fixture.name}`,
        status: fixture.status,
        ...(isRendered ? {} : { originalVideoKey: storageKey, fileSize: BigInt(size) }),
      },
      update: {
        status: fixture.status,
        ...(isRendered ? {} : { originalVideoKey: storageKey, fileSize: BigInt(size) }),
      },
    });

    await prisma.mediaAsset.upsert({
      where: { id: `${stamp}-asset-${fixture.name}` },
      create: {
        id: `${stamp}-asset-${fixture.name}`,
        projectId,
        type: isRendered ? "EXPORTED_VIDEO" : "ORIGINAL_VIDEO",
        r2Key: storageKey,
        mimeType: "application/octet-stream",
        sizeBytes: BigInt(size),
        isPermanent: fixture.permanent,
        createdAt: fixture.createdAt,
      },
      update: {
        r2Key: storageKey,
        isPermanent: fixture.permanent,
        deletedAt: null,
        createdAt: fixture.createdAt,
      },
    });

    if (fixture.name === "processing") {
      await prisma.transcriptionJob.upsert({
        where: { id: `${stamp}-job-processing` },
        create: {
          id: `${stamp}-job-processing`,
          projectId,
          userId,
          status: "running",
          lockedAt: new Date(now.getTime() - 45 * 60 * 1000),
          lockedBy: "cleanup-test",
        },
        update: { status: "running", lockedAt: old },
      });
    }

    if (fixture.name === "retry") {
      await prisma.storageCleanup.upsert({
        where: { storageKey },
        create: {
          storageKey,
          assetCreatedAt: old,
          expiresAt: new Date(old.getTime() + 6 * 60 * 60 * 1000),
          sizeBytes: BigInt(size),
          cleanupStatus: "FAILED",
          cleanupAttempts: 2,
          lastCleanupError: "TemporaryFailure",
        },
        update: {
          cleanupStatus: "FAILED",
          cleanupAttempts: 2,
          deletedAt: null,
        },
      });
    }

    if (isRendered) {
      const jobId = `${stamp}-render-job`;
      await prisma.renderJob.upsert({
        where: { id: jobId },
        create: {
          id: jobId,
          projectId,
          userId,
          status: "completed",
          outputKey: storageKey,
          outputSizeBytes: BigInt(size),
          completedAt: old,
        },
        update: { status: "completed", outputKey: storageKey },
      });
      await prisma.exportRecord.upsert({
        where: { id: `${stamp}-export-record` },
        create: {
          id: `${stamp}-export-record`,
          projectId,
          renderJobId: jobId,
          userId,
          format: "MP4",
          r2Key: storageKey,
          sizeBytes: BigInt(size),
          createdAt: old,
        },
        update: { r2Key: storageKey, sizeBytes: BigInt(size) },
      });
    }
  }

  logSummary("fixtures_seeded", { assets: fixtures.length, sizeBytes: size });
}

async function verify() {
  const expiredKey = key(`${stamp}-expired`, "original", "expired.bin");
  const recentKey = key(`${stamp}-recent`, "original", "recent.bin");
  const processingKey = key(`${stamp}-processing`, "original", "processing.bin");
  const permanentKey = key(`${stamp}-permanent`, "original", "permanent.bin");
  const retryKey = key(`${stamp}-retry`, "original", "retry.bin");
  const replacedKey = key(`${stamp}-replaced`, "original", "replaced.bin");
  const renderedKey = key(`${stamp}-rendered`, "exports", "rendered.bin");

  const [expired, recent, processing, permanent, missing, retry, replaced, rendered] =
    await Promise.all([
      prisma.mediaAsset.findUnique({ where: { id: `${stamp}-asset-expired` } }),
      prisma.mediaAsset.findUnique({ where: { id: `${stamp}-asset-recent` } }),
      prisma.mediaAsset.findUnique({ where: { id: `${stamp}-asset-processing` } }),
      prisma.mediaAsset.findUnique({ where: { id: `${stamp}-asset-permanent` } }),
      prisma.mediaAsset.findUnique({ where: { id: `${stamp}-asset-missing` } }),
      prisma.mediaAsset.findUnique({ where: { id: `${stamp}-asset-retry` } }),
      prisma.mediaAsset.findUnique({ where: { id: `${stamp}-asset-replaced` } }),
      prisma.mediaAsset.findUnique({ where: { id: `${stamp}-asset-rendered` } }),
    ]);

  assert(expired?.deletedAt, "Expired completed asset was not marked deleted.");
  assert(!(await objectExists(expiredKey)), "Expired object still exists.");
  assert(await objectExists(recentKey), "Recent object was deleted too early.");
  assert(!recent?.deletedAt, "Recent asset was marked deleted too early.");
  assert(await objectExists(processingKey), "Processing object was deleted.");
  assert(!processing?.deletedAt, "Processing asset was marked deleted.");
  assert(await objectExists(permanentKey), "Permanent object was deleted.");
  assert(!permanent?.deletedAt, "Permanent asset was marked deleted.");
  assert(missing?.deletedAt, "Missing object was not treated as cleaned.");
  assert(!(await objectExists(retryKey)), "Failed cleanup row was not retried.");
  assert(retry?.deletedAt, "Retried asset was not marked deleted.");
  assert(await objectExists(replacedKey), "Replaced object was deleted.");
  assert(!replaced?.deletedAt, "Replaced asset was marked deleted.");
  assert(rendered?.deletedAt, "Completed render output was not marked deleted.");
  assert(!(await objectExists(renderedKey)), "Completed render output still exists.");

  const [expiredProject, renderedJob, exportRecord, retryState, replacedState] =
    await Promise.all([
      prisma.project.findUnique({ where: { id: `${stamp}-expired` }, select: { originalVideoKey: true } }),
      prisma.renderJob.findUnique({ where: { id: `${stamp}-render-job` }, select: { outputKey: true } }),
      prisma.exportRecord.findUnique({ where: { id: `${stamp}-export-record` }, select: { r2Key: true } }),
      prisma.storageCleanup.findUnique({ where: { storageKey: retryKey }, select: { cleanupStatus: true, cleanupAttempts: true } }),
      prisma.storageCleanup.findUnique({ where: { storageKey: replacedKey }, select: { cleanupStatus: true, expiresAt: true } }),
    ]);
  assert(expiredProject?.originalVideoKey === null, "Expired source pointer was not cleared.");
  assert(renderedJob?.outputKey === null, "Completed render pointer was not cleared.");
  assert(exportRecord?.r2Key === null, "Export pointer was not cleared.");
  assert(retryState?.cleanupStatus === "DELETED" && retryState.cleanupAttempts >= 3, "Failed cleanup retry state is incorrect.");
  assert(replacedState?.cleanupStatus === "PENDING" && replacedState.expiresAt > new Date(), "Replacement retention window was not reset.");

  logSummary("cleanup_fixture_verification_passed", {
    recentRetained: true,
    processingProtected: true,
    permanentProtected: true,
    completedAssetsDeleted: true,
    missingObjectHandled: true,
    failureRetried: true,
    objectReplacementDeferred: true,
    recordsPreserved: true,
  });
}

async function startMockStorage(): Promise<{
  server: Server;
  endpoint: string;
}> {
  const objects = new Map<string, Date>();
  const expiredKeys = [
    key(`${stamp}-expired`, "original", "expired.bin"),
    key(`${stamp}-retry`, "original", "retry.bin"),
    key(`${stamp}-rendered`, "exports", "rendered.bin"),
  ];
  for (const storageKey of expiredKeys) objects.set(storageKey, old);
  objects.set(key(`${stamp}-recent`, "original", "recent.bin"), recent);
  objects.set(key(`${stamp}-processing`, "original", "processing.bin"), old);
  objects.set(key(`${stamp}-permanent`, "original", "permanent.bin"), old);
  objects.set(key(`${stamp}-replaced`, "original", "replaced.bin"), new Date());

  const server = createServer((request, response) => {
    const path = new URL(request.url ?? "/", "http://localhost").pathname;
    const prefix = `/${bucket}/`;
    if (!path.startsWith(prefix)) {
      response.writeHead(404).end();
      return;
    }
    const storageKey = decodeURIComponent(path.slice(prefix.length));
    if (request.method === "HEAD") {
      const lastModified = objects.get(storageKey);
      if (!lastModified) {
        response.writeHead(404, { "x-amz-request-id": "test" }).end();
        return;
      }
      response
        .writeHead(200, {
          "Content-Length": String(size),
          "Content-Type": "application/octet-stream",
          "Last-Modified": lastModified.toUTCString(),
          ETag: '"cleanup-test-etag"',
        })
        .end();
      return;
    }
    if (request.method === "DELETE") {
      objects.delete(storageKey);
      response.writeHead(204, { "x-amz-request-id": "test" }).end();
      return;
    }
    response.writeHead(405).end();
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Mock storage failed to start");
  return { server, endpoint: `http://127.0.0.1:${address.port}` };
}

async function runEndToEnd() {
  await seed();
  const mock = await startMockStorage();
  process.env.AWS_ENDPOINT_URL_S3 = mock.endpoint;
  process.env.AWS_ACCESS_KEY_ID = "test-access-key";
  process.env.AWS_SECRET_ACCESS_KEY = "test-secret-key";
  process.env.CAPGEN_STORAGE_BUCKET = bucket;
  createStorage(mock.endpoint);
  try {
    const { default: cleanupFunction } = await import(
      "../neon-functions/capgen-storage-cleanup/index"
    );
    const invocationId = `cleanup-test-${Date.now()}`;
    const invoke = () =>
      cleanupFunction.fetch(
        new Request("http://localhost/cleanup", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-neon-trigger-invocation-id": invocationId,
          },
          body: JSON.stringify({
            version: 1,
            invocation_id: invocationId,
            trigger: { type: "schedule", id: "trigger-test", name: "cleanup-test" },
            data: { scheduled_at: new Date().toISOString() },
          }),
        })
      );

    const first = await invoke();
    assert(first.ok, `First cleanup run failed (${first.status}).`);
    const firstStats = (await first.json()) as Record<string, unknown>;
    assert(firstStats.successfullyDeleted === 3, "Unexpected deletion count in first run.");
    assert(firstStats.totalExpiredAssetsFound === 6, "Expired asset summary missed protected items.");
    assert(firstStats.alreadyMissing === 1, "Missing object was not counted.");
    assert(firstStats.failedDeletions === 0, "Unexpected failure in first cleanup run.");
    assert(firstStats.assetsSkippedBecauseProcessing === 1, "Processing asset was not counted as skipped.");
    assert(firstStats.staleProcessingJobsFlagged === 1, "Stale processing job was not flagged.");
    await verify();

    const second = await invoke();
    assert(second.ok, `Second cleanup run failed (${second.status}).`);
    const secondStats = (await second.json()) as Record<string, unknown>;
    assert(secondStats.successfullyDeleted === 0, "Duplicate run deleted assets again.");
    await verify();
    logSummary("end_to_end_cleanup_passed", { firstStats, secondStats });
  } finally {
    storage?.destroy();
    await new Promise<void>((resolve, reject) =>
      mock.server.close((error) => (error ? reject(error) : resolve()))
    );
  }
}

async function smokeTestNeonStorage() {
  createStorage();
  const smokeKey = `cleanup-smoke/${stamp}-${Date.now()}.txt`;
  try {
    await put(smokeKey);
    assert(await objectExists(smokeKey), "Neon Object Storage upload/head failed.");
    await storage!.send(new DeleteObjectCommand({ Bucket: bucket, Key: smokeKey }));
    assert(!(await objectExists(smokeKey)), "Neon Object Storage delete failed.");
    logSummary("neon_object_storage_sdk_smoke_passed", { bucket });
  } finally {
    storage?.destroy();
  }
}

function logSummary(event: string, fields: Record<string, unknown>) {
  console.log(JSON.stringify({ event, ...fields }));
}

const mode = process.argv[2];
async function main() {
  try {
    if (mode === "run") await runEndToEnd();
    else if (mode === "provider-smoke") await smokeTestNeonStorage();
    else throw new Error("Use run or provider-smoke.");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
