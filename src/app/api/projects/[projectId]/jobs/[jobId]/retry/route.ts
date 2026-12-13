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

const bodySchema = z.object({
  jobType: z.enum(["transcription", "render"]),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ projectId: string; jobId: string }> }
) {
  const user = await requireSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { projectId, jobId } = await context.params;
  const projectSource = await prisma.project.findFirst({
    where: { id: projectId, userId: user.id },
    select: {
      originalVideoKey: true,
      mediaAssets: {
        where: { type: "ORIGINAL_VIDEO" },
        orderBy: { createdAt: "asc" },
        take: 1,
        select: { r2Key: true, createdAt: true },
      },
    },
  });
  const originalVideoAsset = projectSource?.mediaAssets.find(
    (asset) => asset.r2Key === projectSource.originalVideoKey
  );
  if (
    !projectSource?.originalVideoKey ||
    (originalVideoAsset && isSourceVideoExpired(originalVideoAsset.createdAt))
  ) {
    return NextResponse.json(
      { error: "The source video is no longer available because it was removed after 6 hours." },
      { status: 410 }
    );
  }

  const parsed = bodySchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid jobType" }, { status: 400 });
  }

  if (parsed.data.jobType === "transcription") {
    const job = await prisma.transcriptionJob.findFirst({
      where: { id: jobId, projectId, userId: user.id },
    });
    if (!job) {
      return NextResponse.json({ error: "Job not found" }, { status: 404 });
    }
    if (job.status !== "failed" && job.status !== "cancelled") {
      return NextResponse.json(
        { error: "Only failed or cancelled jobs can be retried." },
        { status: 400 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.project.update({
        where: { id: projectId },
        data: { status: "uploaded", errorMessage: null },
      });
      return tx.transcriptionJob.update({
        where: { id: jobId },
        data: {
          status: "pending",
          stage: "queued",
          errorMessage: null,
          lockedAt: null,
          lockedBy: null,
        },
      });
    });

    return NextResponse.json({ job: updated });
  }

  const renderJob = await prisma.renderJob.findFirst({
    where: { id: jobId, projectId, userId: user.id },
  });
  if (!renderJob) {
    return NextResponse.json({ error: "Render job not found" }, { status: 404 });
  }
  if (renderJob.status !== "failed" && renderJob.status !== "cancelled") {
    return NextResponse.json(
      { error: "Only failed or cancelled render jobs can be retried." },
      { status: 400 }
    );
  }

  const resolution = renderJob.resolution as "720p" | "1080p" | "original";
  const quotaCheck = await assertCanExportVideo(user.id, resolution);
  if (!quotaCheck.ok) {
    return NextResponse.json(
      { error: quotaCheck.reason },
      { status: quotaCheck.code }
    );
  }

  const usagePeriodKey = getCurrentPeriodKey();
  const reserved = await reserveExportSlot(
    user.id,
    quotaCheck.summary.entitlements.monthlyExports,
    usagePeriodKey
  );
  if (!reserved) {
    return NextResponse.json(
      { error: "Monthly video export limit reached." },
      { status: 403 }
    );
  }

  let updated;
  try {
    updated = await prisma.$transaction(async (tx) => {
      await tx.project.update({
        where: { id: projectId },
        data: { status: "rendering", errorMessage: null },
      });
      const retried = await tx.renderJob.update({
        where: { id: jobId },
        data: {
          status: "pending",
          progress: 0,
          errorMessage: null,
          lockedAt: null,
          lockedBy: null,
        },
      });
      await tx.exportRecord.create({
        data: {
          projectId,
          renderJobId: jobId,
          userId: user.id,
          format: "MP4",
          resolution: renderJob.resolution,
        },
      });
      return retried;
    });
  } catch (error) {
    await releaseExportSlot(user.id, usagePeriodKey);
    throw error;
  }

  return NextResponse.json({ job: updated });
}
