import crypto from "node:crypto";

export function getNeonFunctionUrl(functionName: string): string | null {
  const branchId = process.env.NEON_BRANCH_ID;
  const suffix = process.env.NEON_FUNCTION_HOST_SUFFIX?.replace(/^\.+/, "");
  if (!branchId || !suffix) return null;
  return `https://${branchId}-${functionName}.${suffix}/`;
}

export async function invokeNeonFunction(
  functionName: string,
  init?: RequestInit
): Promise<{ ok: boolean; status: number; body: string; url: string | null }> {
  const url = getNeonFunctionUrl(functionName);
  if (!url) {
    return { ok: false, status: 503, body: "Functions not configured", url: null };
  }
  try {
    const res = await fetch(url, init);
    const body = await res.text();
    return { ok: res.ok, status: res.status, body, url };
  } catch (err) {
    return {
      ok: false,
      status: 502,
      body: err instanceof Error ? err.message : "Function fetch failed",
      url,
    };
  }
}

export async function checkNeonAiGateway(): Promise<{
  configured: boolean;
  reachable: boolean;
  status: number;
  modelCount: number;
  enabledCount: number;
  note?: string;
}> {
  const baseUrl = process.env.NEON_AI_GATEWAY_BASE_URL;
  const token = process.env.NEON_AI_GATEWAY_TOKEN;
  if (!baseUrl || !token) {
    return {
      configured: false,
      reachable: false,
      status: 503,
      modelCount: 0,
      enabledCount: 0,
    };
  }

  const res = await fetch(`${baseUrl}/v1/models`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    return {
      configured: true,
      reachable: false,
      status: res.status,
      modelCount: 0,
      enabledCount: 0,
      note: await res.text(),
    };
  }

  const data = await res.json();
  const models: Array<{ enabled?: boolean; unavailable_reason?: string }> =
    data?.data ?? [];
  const enabledCount = models.filter((m) => m.enabled !== false).length;

  return {
    configured: true,
    reachable: true,
    status: res.status,
    modelCount: models.length,
    enabledCount,
    note:
      enabledCount === 0 && models[0]?.unavailable_reason
        ? `Gateway reachable (${models.length} models listed); ${models[0].unavailable_reason}`
        : undefined,
  };
}

export function getNeonRealtimeStatus(): {
  configured: boolean;
  url: string | null;
  hasSecret: boolean;
  sampleSignatureValid: boolean;
} {
  const url = process.env.NEON_REALTIME_URL ?? null;
  const secret = process.env.NEON_REALTIME_SECRET ?? null;
  if (!url || !secret) {
    return {
      configured: false,
      url,
      hasSecret: false,
      sampleSignatureValid: false,
    };
  }

  const payload = `capgen-health:${Date.now()}`;
  const sig = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("hex");

  return {
    configured: true,
    url,
    hasSecret: true,
    sampleSignatureValid: sig.length === 64,
  };
}
