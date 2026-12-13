export const TEMP_ASSET_RETENTION_MS = 6 * 60 * 60 * 1000;
export const STORAGE_CLEANUP_BATCH_SIZE = 100;
export const STALE_CLAIM_MS = 15 * 60 * 1000;

export function getAssetExpiresAt(createdAt: Date): Date {
  return new Date(createdAt.getTime() + TEMP_ASSET_RETENTION_MS);
}

const CAPGEN_OBJECT_KEY =
  /^users\/[^/]+\/projects\/[^/]+\/(original|audio|thumbnails|exports)\/[^/]+$/;

export function isCapGenTemporaryObjectKey(key: string): boolean {
  return CAPGEN_OBJECT_KEY.test(key);
}

export function isObjectNewerThanAsset(params: {
  lastModified?: Date;
  assetCreatedAt: Date;
  objectSize?: number;
  recordedSize?: bigint | number;
}): boolean {
  const { lastModified, assetCreatedAt, objectSize, recordedSize } = params;
  if (
    lastModified &&
    lastModified.getTime() > assetCreatedAt.getTime() + 60_000
  ) {
    return true;
  }
  return (
    objectSize !== undefined &&
    recordedSize !== undefined &&
    Number(recordedSize) > 0 &&
    objectSize !== Number(recordedSize)
  );
}

export function isTransientStorageError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const value = error as {
    name?: string;
    code?: string;
    $metadata?: { httpStatusCode?: number };
  };
  const code = value.code ?? value.name ?? "";
  const status = value.$metadata?.httpStatusCode;
  return (
    status === 408 ||
    status === 429 ||
    (typeof status === "number" && status >= 500) ||
    [
      "TimeoutError",
      "RequestTimeout",
      "ECONNRESET",
      "EPIPE",
      "ETIMEDOUT",
      "Throttling",
      "SlowDown",
    ].includes(code)
  );
}

export function getSafeStorageErrorCode(error: unknown): string {
  if (!error || typeof error !== "object") return "UNKNOWN_STORAGE_ERROR";
  const value = error as {
    name?: string;
    code?: string;
    $metadata?: { httpStatusCode?: number };
  };
  const code = value.code ?? value.name;
  if (code && /^[A-Za-z0-9_-]{1,64}$/.test(code)) return code;
  const status = value.$metadata?.httpStatusCode;
  return typeof status === "number"
    ? `HTTP_${status}`
    : "UNKNOWN_STORAGE_ERROR";
}
