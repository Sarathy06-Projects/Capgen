import { describe, it, expect } from "vitest";
import {
  getPlanEntitlements,
  canExportResolution,
  getCurrentPeriodKey,
} from "../src/lib/plans";
import { sanitizeFilename, buildR2Key } from "../src/lib/r2";
import { checkRateLimit } from "../src/lib/rate-limit";
import {
  getSourceVideoExpiresAt,
  isSourceVideoExpired,
} from "../src/lib/video-retention";

describe("SaaS Plan Entitlements", () => {
  it("enforces resolution limits by plan tier", () => {
    expect(canExportResolution("FREE", "720p")).toBe(true);
    expect(canExportResolution("FREE", "1080p")).toBe(false);
    expect(canExportResolution("FREE", "original")).toBe(false);

    expect(canExportResolution("PRO", "1080p")).toBe(true);
    expect(canExportResolution("PRO", "original")).toBe(true);
    expect(getPlanEntitlements("FREE").monthlyTranscriptionMinutes).toBe(3);
    expect(getPlanEntitlements("FREE").maxVideoDurationSeconds).toBe(180);
    expect(getPlanEntitlements("FREE").monthlyExports).toBe(3);
    expect(getPlanEntitlements("PRO").monthlyPriceUsd).toBe(19);
    expect(getPlanEntitlements("FREE").watermarkRequired).toBe(true);
    expect(getPlanEntitlements("PRO").watermarkRequired).toBe(false);
  });

  it("formats UTC period key YYYY-MM", () => {
    const key = getCurrentPeriodKey(new Date("2026-12-10T00:00:00Z"));
    expect(key).toBe("2026-12");
  });
});

describe("Storage Key Isolation & Rate Limiting", () => {
  it("expires source videos six hours after upload", () => {
    const uploadedAt = new Date("2026-12-13T12:00:00.000Z");
    expect(getSourceVideoExpiresAt(uploadedAt).toISOString()).toBe(
      "2026-12-13T18:00:00.000Z"
    );
    expect(
      isSourceVideoExpired(uploadedAt, new Date("2026-12-13T17:59:59.999Z"))
    ).toBe(false);
    expect(
      isSourceVideoExpired(uploadedAt, new Date("2026-12-13T18:00:00.000Z"))
    ).toBe(true);
  });

  it("sanitizes filenames and scopes R2 keys to user & project", () => {
    expect(sanitizeFilename("../../evil video (1).mp4")).not.toContain("..");
    const key = buildR2Key("user_123", "proj_456", "original", "clip.mp4");
    expect(key.startsWith("users/user_123/projects/proj_456/original/")).toBe(
      true
    );
  });

  it("blocks requests exceeding rate limit window", () => {
    const key = `test-rl-${Date.now()}`;
    expect(checkRateLimit(key, 2, 10_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 10_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 10_000).allowed).toBe(false);
  });
});
