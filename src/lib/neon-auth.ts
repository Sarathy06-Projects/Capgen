import { createNeonAuth } from "@neon/auth/next/server";

let neonAuthInstance: ReturnType<typeof createNeonAuth> | null = null;

export function getNeonAuth() {
  if (neonAuthInstance) return neonAuthInstance;

  const baseUrl = process.env.NEON_AUTH_BASE_URL;
  const secret =
    process.env.NEON_AUTH_COOKIE_SECRET ||
    process.env.AUTH_SECRET ||
    "fallback-dev-secret-at-least-32-characters-long";

  if (!baseUrl) {
    throw new Error("NEON_AUTH_BASE_URL is not configured.");
  }

  neonAuthInstance = createNeonAuth({
    baseUrl,
    cookies: { secret },
  });

  return neonAuthInstance;
}
