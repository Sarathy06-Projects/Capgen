export const SOURCE_VIDEO_RETENTION_MS = 6 * 60 * 60 * 1000;

export function getSourceVideoExpiresAt(uploadedAt: Date | string): Date {
  return new Date(new Date(uploadedAt).getTime() + SOURCE_VIDEO_RETENTION_MS);
}

export function isSourceVideoExpired(
  uploadedAt: Date | string,
  now = new Date()
): boolean {
  return getSourceVideoExpiresAt(uploadedAt).getTime() <= now.getTime();
}
