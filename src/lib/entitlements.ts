import { prisma } from "@/lib/db";
import {
  getPlanEntitlements,
  canExportResolution,
  type PlanEntitlements,
} from "@/lib/plans";
export { getCurrentPeriodKey } from "@/lib/plans";
import { getCurrentPeriodKey } from "@/lib/plans";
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

  const [subscription, usageRecord, projectCount, projectsForStorage] = await Promise.all([
    prisma.subscription.findUnique({ where: { userId } }),
    prisma.usageRecord.findUnique({
      where: { userId_periodKey: { userId, periodKey } },
    }),
    prisma.project.count({ where: { userId } }),
    prisma.project.findMany({
      where: { userId },
      select: { id: true, originalVideoKey: true, fileSize: true },
    }),
  ]);

  const now = new Date();
  const isActiveSub =
    subscription &&
    (subscription.status === "ACTIVE" || subscription.status === "TRIALING") &&
    (!subscription.currentPeriodEnd || subscription.currentPeriodEnd > now);
  const tier: PlanTier = isActiveSub ? subscription.planTier : "FREE";
  const entitlements = getPlanEntitlements(tier);

  const transcriptionMinutes = usageRecord?.transcriptionMinutes ?? 0;
  const exportsCount = usageRecord?.exportsCount ?? 0;
  // Duplicated projects share their source object, so count each stored video once.
  // Storage is a current account balance and must not reset with monthly usage.
  const storedKeys = new Set<string>();
  const storageBytes = projectsForStorage.reduce((total, project) => {
    const key = project.originalVideoKey ?? `project:${project.id}`;
    if (storedKeys.has(key)) return total;
    storedKeys.add(key);
    return total + Number(project.fileSize ?? BigInt(0));
  }, 0);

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
  fileSizeBytes: number,
  durationSeconds?: number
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

  if (
    durationSeconds !== undefined &&
    durationSeconds > entitlements.maxVideoDurationSeconds
  ) {
    return {
      ok: false,
      reason: `Video duration exceeds your ${entitlements.name} plan limit of ${Math.round(entitlements.maxVideoDurationSeconds / 60)} minutes.`,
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

  if (
    summary.remaining.transcriptionMinutes <= 0 ||
    (durationSeconds !== undefined &&
      durationSeconds / 60 > summary.remaining.transcriptionMinutes)
  ) {
    return {
      ok: false,
      reason: `This video exceeds your remaining monthly transcription allowance (${summary.remaining.transcriptionMinutes.toFixed(1)} min of ${entitlements.monthlyTranscriptionMinutes} min remaining).`,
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

export async function reserveExportSlot(
  userId: string,
  monthlyLimit: number,
  periodKey = getCurrentPeriodKey()
): Promise<boolean> {
  await prisma.usageRecord.upsert({
    where: { userId_periodKey: { userId, periodKey } },
    create: { userId, periodKey },
    update: {},
  });

  const reserved = await prisma.usageRecord.updateMany({
    where: { userId, periodKey, exportsCount: { lt: monthlyLimit } },
    data: { exportsCount: { increment: 1 } },
  });
  return reserved.count === 1;
}

export async function releaseExportSlot(
  userId: string,
  periodKey = getCurrentPeriodKey()
): Promise<void> {
  await prisma.usageRecord.updateMany({
    where: { userId, periodKey, exportsCount: { gt: 0 } },
    data: { exportsCount: { decrement: 1 } },
  });
}

export async function recordTranscriptionUsage(
  userId: string,
  durationSeconds: number
): Promise<void> {
  const periodKey = getCurrentPeriodKey();
  const minutes = Math.max(0.1, Number((durationSeconds / 60).toFixed(2)));
  const summary = await getUserEntitlementSummary(userId);

  if (durationSeconds > summary.entitlements.maxVideoDurationSeconds) {
    throw new Error(
      `Video duration exceeds your ${summary.entitlements.name} plan limit of ${Math.round(summary.entitlements.maxVideoDurationSeconds / 60)} minutes.`
    );
  }

  await prisma.usageRecord.upsert({
    where: { userId_periodKey: { userId, periodKey } },
    create: { userId, periodKey },
    update: {},
  });

  const reserved = await prisma.usageRecord.updateMany({
    where: {
      userId,
      periodKey,
      transcriptionMinutes: {
        lte: summary.entitlements.monthlyTranscriptionMinutes - minutes,
      },
    },
    data: { transcriptionMinutes: { increment: minutes } },
  });

  if (reserved.count === 0) {
    throw new Error(
      `This video exceeds your remaining monthly transcription allowance (${summary.remaining.transcriptionMinutes.toFixed(1)} min remaining).`
    );
  }
}

export async function releaseTranscriptionUsage(
  userId: string,
  durationSeconds: number,
  periodKey = getCurrentPeriodKey()
): Promise<void> {
  const minutes = Math.max(0.1, Number((durationSeconds / 60).toFixed(2)));
  await prisma.usageRecord.updateMany({
    where: {
      userId,
      periodKey,
      transcriptionMinutes: { gte: minutes },
    },
    data: { transcriptionMinutes: { decrement: minutes } },
  });
}
