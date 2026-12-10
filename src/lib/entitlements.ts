import { prisma } from "@/lib/db";
import {
  getCurrentPeriodKey,
  getPlanEntitlements,
  canExportResolution,
  type PlanEntitlements,
} from "@/lib/plans";
import type { PlanTier } from "@prisma/client";

export interface UserQuotaSummary {
  tier: PlanTier;
  entitlements: PlanEntitlements;
  periodKey: string;
  usage: {
    transcriptionMinutes: number;
    exportsCount: number;
    storageBytes: number;
    projectCount: number;
  };
  remaining: {
    transcriptionMinutes: number;
    exportsCount: number;
    storageBytes: number;
    projects: number;
  };
}

export async function getUserEntitlementSummary(
  userId: string
): Promise<UserQuotaSummary> {
  const periodKey = getCurrentPeriodKey();

  const [subscription, usageRecord, projectCount] = await Promise.all([
    prisma.subscription.findUnique({ where: { userId } }),
    prisma.usageRecord.findUnique({
      where: { userId_periodKey: { userId, periodKey } },
    }),
    prisma.project.count({ where: { userId } }),
  ]);

  const isActiveSub =
    subscription &&
    (subscription.status === "ACTIVE" || subscription.status === "TRIALING");
  const tier: PlanTier = isActiveSub ? subscription.planTier : "FREE";
  const entitlements = getPlanEntitlements(tier);

  const transcriptionMinutes = usageRecord?.transcriptionMinutes ?? 0;
  const exportsCount = usageRecord?.exportsCount ?? 0;
  const storageBytes = Number(usageRecord?.storageBytes ?? BigInt(0));

  return {
    tier,
    entitlements,
    periodKey,
    usage: {
      transcriptionMinutes,
      exportsCount,
      storageBytes,
      projectCount,
    },
    remaining: {
      transcriptionMinutes: Math.max(
        0,
        entitlements.monthlyTranscriptionMinutes - transcriptionMinutes
      ),
      exportsCount: Math.max(0, entitlements.monthlyExports - exportsCount),
      storageBytes: Math.max(0, entitlements.maxStorageBytes - storageBytes),
      projects: Math.max(0, entitlements.maxProjects - projectCount),
    },
  };
}

export async function assertCanCreateProject(
  userId: string,
  fileSizeBytes: number
): Promise<{ ok: true; summary: UserQuotaSummary } | { ok: false; reason: string; code: number }> {
  const summary = await getUserEntitlementSummary(userId);
  const { entitlements, usage } = summary;

  if (usage.projectCount >= entitlements.maxProjects) {
    return {
      ok: false,
      reason: `Project limit reached (${entitlements.maxProjects} projects on ${entitlements.name} plan). Upgrade or delete older projects.`,
      code: 403,
    };
  }

  if (fileSizeBytes > entitlements.maxFileSizeBytes) {
    const maxMb = Math.round(entitlements.maxFileSizeBytes / (1024 * 1024));
    return {
      ok: false,
      reason: `File size exceeds your ${entitlements.name} plan limit of ${maxMb} MB.`,
      code: 413,
    };
  }

  if (usage.storageBytes + fileSizeBytes > entitlements.maxStorageBytes) {
    return {
      ok: false,
      reason: `Storage quota exceeded on ${entitlements.name} plan. Upgrade or delete unused projects.`,
      code: 403,
    };
  }

  if (summary.remaining.transcriptionMinutes <= 0) {
    return {
      ok: false,
      reason: `Monthly transcription allowance (${entitlements.monthlyTranscriptionMinutes} min) exhausted.`,
      code: 403,
    };
  }

  return { ok: true, summary };
}

export async function assertCanExportVideo(
  userId: string,
  resolution: "720p" | "1080p" | "original"
): Promise<{ ok: true; summary: UserQuotaSummary } | { ok: false; reason: string; code: number }> {
  const summary = await getUserEntitlementSummary(userId);
  const { entitlements, remaining, tier } = summary;

  if (remaining.exportsCount <= 0) {
    return {
      ok: false,
      reason: `Monthly export limit (${entitlements.monthlyExports} exports on ${entitlements.name} plan) reached.`,
      code: 403,
    };
  }

  if (!canExportResolution(tier, resolution)) {
    return {
      ok: false,
      reason: `${resolution} export requires Creator Pro or Studio & Agency plan.`,
      code: 403,
    };
  }

  return { ok: true, summary };
}

export async function recordTranscriptionUsage(
  userId: string,
  durationSeconds: number
): Promise<void> {
  const periodKey = getCurrentPeriodKey();
  const minutes = Math.max(0.1, Number((durationSeconds / 60).toFixed(2)));

  await prisma.usageRecord.upsert({
    where: { userId_periodKey: { userId, periodKey } },
    create: {
      userId,
      periodKey,
      transcriptionMinutes: minutes,
    },
    update: {
      transcriptionMinutes: { increment: minutes },
    },
  });
}

export async function recordExportUsage(userId: string): Promise<void> {
  const periodKey = getCurrentPeriodKey();
  await prisma.usageRecord.upsert({
    where: { userId_periodKey: { userId, periodKey } },
    create: {
      userId,
      periodKey,
      exportsCount: 1,
    },
    update: {
      exportsCount: { increment: 1 },
    },
  });
}

export async function adjustStorageUsage(
  userId: string,
  deltaBytes: number
): Promise<void> {
  const periodKey = getCurrentPeriodKey();
  const existing = await prisma.usageRecord.findUnique({
    where: { userId_periodKey: { userId, periodKey } },
  });

  const current = Number(existing?.storageBytes ?? BigInt(0));
  const next = Math.max(0, current + deltaBytes);

  await prisma.usageRecord.upsert({
    where: { userId_periodKey: { userId, periodKey } },
    create: {
      userId,
      periodKey,
      storageBytes: BigInt(next),
    },
    update: {
      storageBytes: BigInt(next),
    },
  });
}
