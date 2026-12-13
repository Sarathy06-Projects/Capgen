import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireSessionUser } from "@/lib/auth";
import {
  assertCanExportVideo,
  releaseExportSlot,
  reserveExportSlot,
} from "@/lib/entitlements";
import { getCurrentPeriodKey } from "@/lib/plans";
import { isSourceVideoExpired } from "@/lib/video-retention";

const startSchema = z.object({
  resolution: z.enum(["720p", "1080p", "original"]),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  const user = await requireSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { projectId } = await context.params;
  const project = await prisma.project.findFirst({
    where: { id: projectId, userId: user.id },
    select: {
      id: true,
      originalVideoKey: true,
      mediaAssets: {
        where: { type: "ORIGINAL_VIDEO" },
        orderBy: { createdAt: "asc" },
        take: 1,
        select: { r2Key: true, createdAt: true },
      },
    },
  });
  if (!project?.originalVideoKey) {
    return NextResponse.json({ error: "Source video not found." }, { status: 404 });
  }
  const originalVideoAsset = project.mediaAssets.find(
    (asset) => asset.r2Key === project.originalVideoKey
  );
  if (
    originalVideoAsset &&
    isSourceVideoExpired(originalVideoAsset.createdAt)
  ) {
    return NextResponse.json(
      { error: "The source video was automatically deleted 6 hours after upload. Subtitle exports are still available." },
      { status: 410 }
    );
  }

  const parsed = startSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid export resolution." }, { status: 400 });
  }
  const quota = await assertCanExportVideo(user.id, parsed.data.resolution);
  if (!quota.ok) {
    return NextResponse.json({ error: quota.reason }, { status: quota.code });
  }

  const periodKey = getCurrentPeriodKey();
  const reserved = await reserveExportSlot(
    user.id,
    quota.summary.entitlements.monthlyExports,
    periodKey
  );
  if (!reserved) {
    return NextResponse.json({ error: "Monthly video export limit reached." }, { status: 403 });
  }

  try {
    const exportRecord = await prisma.exportRecord.create({
      data: {
        projectId,
        userId: user.id,
        format: "MP4",
        resolution: parsed.data.resolution,
      },
      select: { id: true },
    });
    return NextResponse.json({
      exportId: exportRecord.id,
      includeWatermark: quota.summary.entitlements.watermarkRequired,
    });
  } catch (error) {
    await releaseExportSlot(user.id, periodKey);
    throw error;
  }
}

const completeSchema = z.object({
  exportId: z.string().min(1),
  sizeBytes: z.number().int().nonnegative(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  const user = await requireSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { projectId } = await context.params;
  const parsed = completeSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid export completion." }, { status: 400 });
  }

  const updated = await prisma.exportRecord.updateMany({
    where: {
      id: parsed.data.exportId,
      projectId,
      userId: user.id,
      renderJobId: null,
      r2Key: null,
      format: "MP4",
    },
    data: { sizeBytes: BigInt(parsed.data.sizeBytes) },
  });
  if (updated.count === 0) {
    return NextResponse.json({ error: "Export reservation not found." }, { status: 404 });
  }
  return NextResponse.json({ completed: true });
}

const cancelSchema = z.object({ exportId: z.string().min(1) });

export async function DELETE(
  req: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  const user = await requireSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { projectId } = await context.params;
  const parsed = cancelSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid export reservation." }, { status: 400 });
  }

  await prisma.$transaction(async (tx) => {
    const reservation = await tx.exportRecord.findFirst({
      where: {
        id: parsed.data.exportId,
        projectId,
        userId: user.id,
        renderJobId: null,
        r2Key: null,
        format: "MP4",
        sizeBytes: 0,
      },
      select: { id: true, createdAt: true },
    });
    if (!reservation) return;

    await tx.exportRecord.delete({ where: { id: reservation.id } });
    await tx.usageRecord.updateMany({
      where: {
        userId: user.id,
        periodKey: getCurrentPeriodKey(reservation.createdAt),
        exportsCount: { gt: 0 },
      },
      data: { exportsCount: { decrement: 1 } },
    });
  });
  return NextResponse.json({ cancelled: true });
}
