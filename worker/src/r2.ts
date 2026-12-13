import fs from "node:fs";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import {
  S3Client,
  GetObjectCommand,
  PutObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";

let client: S3Client | null = null;

function getClient(): S3Client {
  if (client) return client;

  if (
    process.env.AWS_ENDPOINT_URL_S3 &&
    process.env.AWS_ACCESS_KEY_ID &&
    process.env.AWS_SECRET_ACCESS_KEY
  ) {
    client = new S3Client({
      region: process.env.AWS_REGION || "us-east-2",
      endpoint: process.env.AWS_ENDPOINT_URL_S3,
      forcePathStyle: true,
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
      },
    });
    return client;
  }

  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const endpoint =
    process.env.R2_ENDPOINT ||
    (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : undefined);

  if (!endpoint || !accessKeyId || !secretAccessKey) {
    throw new Error(
      "Object storage credentials (Neon AWS_ENDPOINT_URL_S3 or R2_*) are missing in worker environment."
    );
  }

  client = new S3Client({
    region: "auto",
    endpoint,
    credentials: { accessKeyId, secretAccessKey },
  });
  return client;
}

function getBucket(): string {
  return (
    process.env.NEON_STORAGE_BUCKET ||
    process.env.R2_BUCKET_NAME ||
    "uploads"
  );
}

export async function downloadFromR2(
  r2Key: string,
  destinationPath: string
): Promise<void> {
  const res = await getClient().send(
    new GetObjectCommand({
      Bucket: getBucket(),
      Key: r2Key,
    })
  );

  if (!res.Body) {
    throw new Error(`Empty object storage body for key: ${r2Key}`);
  }

  const writeStream = fs.createWriteStream(destinationPath);
  await pipeline(res.Body as Readable, writeStream);
}

export async function uploadToR2(params: {
  r2Key: string;
  filePath: string;
  contentType: string;
}): Promise<number> {
  const stat = await fs.promises.stat(params.filePath);
  const readStream = fs.createReadStream(params.filePath);

  await getClient().send(
    new PutObjectCommand({
      Bucket: getBucket(),
      Key: params.r2Key,
      Body: readStream,
      ContentType: params.contentType,
      ContentLength: stat.size,
    })
  );

  return stat.size;
}

export async function deleteFromR2(r2Key: string): Promise<void> {
  await getClient().send(
    new DeleteObjectCommand({
      Bucket: getBucket(),
      Key: r2Key,
    })
  );
}
