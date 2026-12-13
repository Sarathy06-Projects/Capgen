import { describe, expect, it } from "vitest";
import {
  getAssetExpiresAt,
  isCapGenTemporaryObjectKey,
  isObjectNewerThanAsset,
  isTransientStorageError,
  TEMP_ASSET_RETENTION_MS,
} from "../src/lib/storage-cleanup-policy";

describe("storage cleanup policy", () => {
  it("expires assets exactly six hours after their creation timestamp", () => {
    const createdAt = new Date("2026-12-13T00:00:00.000Z");
    const expiration = getAssetExpiresAt(createdAt);

    expect(expiration.toISOString()).toBe("2026-12-13T06:00:00.000Z");
    expect(expiration.getTime() - createdAt.getTime()).toBe(
      TEMP_ASSET_RETENTION_MS
    );
  });

  it("only permits CapGen project asset keys", () => {
    expect(
      isCapGenTemporaryObjectKey(
        "users/user_1/projects/project_1/original/123-video.mp4"
      )
    ).toBe(true);
    expect(
      isCapGenTemporaryObjectKey("other-app/private/backups/database.sql")
    ).toBe(false);
    expect(
      isCapGenTemporaryObjectKey("users/user_1/projects/project_1/exports")
    ).toBe(false);
  });

  it("defers deletion when the storage object changed after its DB record", () => {
    const assetCreatedAt = new Date("2026-12-13T00:00:00.000Z");
    expect(
      isObjectNewerThanAsset({
        assetCreatedAt,
        lastModified: new Date("2026-12-13T00:02:00.000Z"),
      })
    ).toBe(true);
    expect(
      isObjectNewerThanAsset({
        assetCreatedAt,
        lastModified: new Date("2026-12-12T23:59:59.000Z"),
        objectSize: 10,
        recordedSize: BigInt(10),
      })
    ).toBe(false);
    expect(
      isObjectNewerThanAsset({
        assetCreatedAt,
        objectSize: 11,
        recordedSize: BigInt(10),
      })
    ).toBe(true);
  });

  it("retries throttling and transient provider failures only", () => {
    expect(
      isTransientStorageError({
        name: "SlowDown",
        $metadata: { httpStatusCode: 503 },
      })
    ).toBe(true);
    expect(
      isTransientStorageError({
        name: "AccessDenied",
        $metadata: { httpStatusCode: 403 },
      })
    ).toBe(false);
  });
});
