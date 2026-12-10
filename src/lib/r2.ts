import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

let storageClientInstance: S3Client | null = null;

/**
 * Supports Neon Object Storage (AWS_ENDPOINT_URL_S3, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_REGION)
 * with fallback to Cloudflare R2 credentials if provided.
 */
export function isR2Configured(): boolean {
  const hasNeonStorage = Boolean(
    process.env.AWS_ENDPOINT_URL_S3 &&
      process.env.AWS_ACCESS_KEY_ID &&
      process.env.AWS_SECRET_ACCESS_KEY
  );
  const hasR2 = Boolean(
    process.env.R2_ACCOUNT_ID &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY &&
      process.env.R2_BUCKET_NAME
  );
  return hasNeonStorage || hasR2;
}

export function getR2Bucket(): string {
  return (
    process.env.NEON_STORAGE_BUCKET ||
    process.env.R2_BUCKET_NAME ||
    "uploads"
  );
}

export function getR2Client(): S3Client {
  if (storageClientInstance) return storageClientInstance;

  if (
    process.env.AWS_ENDPOINT_URL_S3 &&
    process.env.AWS_ACCESS_KEY_ID &&
    process.env.AWS_SECRET_ACCESS_KEY
  ) {
    storageClientInstance = new S3Client({
      region: process.env.AWS_REGION || "us-east-2",
      endpoint: process.env.AWS_ENDPOINT_URL_S3,
      forcePathStyle: true,
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      },
    });
    return storageClientInstance;
  }

  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const endpoint =
    process.env.R2_ENDPOINT ||
    (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : undefined);

  if (!endpoint || !accessKeyId || !secretAccessKey) {
    throw new Error(
      "Object storage credentials (Neon AWS_ENDPOINT_URL_S3 or R2_*) are not configured."
    );
  }

  storageClientInstance = new S3Client({
    region: "auto",
    endpoint,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
  });

  return storageClientInstance;
}

export function sanitizeFilename(filename: string): string {
  return filename
    .replace(/\.{2,}/g, "_")
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/_{2,}/g, "_")
    .slice(0, 120);
}

export function buildR2Key(
  userId: string,
  projectId: string,
  folder: "original" | "audio" | "thumbnails" | "exports",
  filename: string
): string {
  const safeName = sanitizeFilename(filename);
  return `users/${userId}/projects/${projectId}/${folder}/${Date.now()}-${safeName}`;
}

export async function createSignedUploadUrl(params: {
  key: string;
  contentType: string;
  contentLength?: number;
  expiresInSeconds?: number;
}): Promise<string> {
  const client = getR2Client();
  const command = new PutObjectCommand({
    Bucket: getR2Bucket(),
    Key: params.key,
    ContentType: params.contentType,
    ...(params.contentLength ? { ContentLength: params.contentLength } : {}),
  });
  return getSignedUrl(client, command, {
    expiresIn: params.expiresInSeconds ?? 900,
  });
}

export async function createSignedDownloadUrl(params: {
  key: string;
  expiresInSeconds?: number;
  downloadFilename?: string;
}): Promise<string> {
  const client = getR2Client();
  const command = new GetObjectCommand({
    Bucket: getR2Bucket(),
    Key: params.key,
    ...(params.downloadFilename
      ? {
          ResponseContentDisposition: `attachment; filename="${sanitizeFilename(
            params.downloadFilename
          )}"`,
        }
      : {}),
  });
  return getSignedUrl(client, command, {
    expiresIn: params.expiresInSeconds ?? 3600,
  });
}

export async function headR2Object(key: string): Promise<{
  exists: boolean;
  contentLength?: number;
  contentType?: string;
}> {
  const client = getR2Client();
  try {
    const res = await client.send(
      new HeadObjectCommand({
        Bucket: getR2Bucket(),
        Key: key,
      })
    );
    return {
      exists: true,
      contentLength: res.ContentLength,
      contentType: res.ContentType,
    };
  } catch {
    return { exists: false };
  }
}

export async function deleteR2Object(key: string): Promise<void> {
  if (!isR2Configured()) return;
  const client = getR2Client();
  await client.send(
    new DeleteObjectCommand({
      Bucket: getR2Bucket(),
      Key: key,
    })
  );
}
