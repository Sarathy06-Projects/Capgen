import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireSessionUser } from "@/lib/auth";
import { assertCanExportVideo } from "@/lib/entitlements";
import {
  exportSubtitleByFormat,
  getDefaultCaptionConfig,
  type CaptionGroupData,
  type CaptionStyleConfig,
} from "@/lib/caption-engine";
import { bigIntToNumber } from "@/lib/serialization";

const exportSchema = z.object({
  format: z.enum(["MP4", "SRT", "VTT", "ASS"]),
  resolution: z.enum(["720p", "1080p", "original"]).default("1080p"),
  qualityPreset: z.enum(["fast", "balanced", "high"]).default("balanced"),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  const user = await requireSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { projectId } = await context.params;
  const project = await prisma.project.findFirst({
    where: { id: projectId, userId: user.id },
    include: {
      captionGroups: { orderBy: { groupIndex: "asc" } },
      captionConfiguration: true,
    },
  });

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const body = await req.json();
  const parsed = exportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid export options" },
      { status: 400 }
    );
  }

  const { format, resolution, qualityPreset } = parsed.data;

  // Subtitle-only export (SRT, VTT, ASS) — synchronous and instant
  if (format === "SRT" || format === "VTT" || format === "ASS") {
    const groups: CaptionGroupData[] = project.captionGroups.map((g) => ({
      id: g.id,
      groupIndex: g.groupIndex,
      text: g.text,
      start: g.start,
      end: g.end,
      speaker: g.speaker,
      words: Array.isArray(g.wordsJson)
        ? (g.wordsJson as unknown as CaptionGroupData["words"])
        : [],
    }));

    const config =
      (project.captionConfiguration?.configJson as unknown as CaptionStyleConfig) ??
      getDefaultCaptionConfig();

    const result = exportSubtitleByFormat({
      format,
      groups,
      config,
      width: project.width ?? 1080,
      height: project.height ?? 1920,
    });

    await prisma.exportRecord.create({
      data: {
        projectId,
        userId: user.id,
        format,
        sizeBytes: BigInt(Buffer.byteLength(result.content, "utf8")),
      },
    });

    return NextResponse.json({
      format,
      filename: `${project.title.replace(/[^a-zA-Z0-9_-]/g, "_")}.${result.extension}`,
      mimeType: result.mimeType,
      content: result.content,
    });
  }

  // MP4 Video Export — enforce subscription quotas & entitlements
  if (!project.originalVideoKey) {
    return NextResponse.json(
      { error: "No source video found for this project." },
      { status: 400 }
    );
  }

  const quotaCheck = await assertCanExportVideo(user.id, resolution);
  if (!quotaCheck.ok) {
    return NextResponse.json(
      { error: quotaCheck.reason },
      { status: quotaCheck.code }
    );
  }

  // Idempotency: prevent duplicate simultaneous render jobs for the same project
  const activeRender = await prisma.renderJob.findFirst({
    where: {
      projectId,
      status: { in: ["pending", "running"] },
    },
  });

  if (activeRender) {
    return NextResponse.json({
      renderJob: {
        ...activeRender,
        outputSizeBytes: bigIntToNumber(activeRender.outputSizeBytes),
      },
      alreadyQueued: true,
    });
  }

  const includeWatermark = quotaCheck.summary.entitlements.watermarkRequired;

  const renderJob = await prisma.$transaction(async (tx) => {
    await tx.project.update({
      where: { id: projectId },
      data: { status: "rendering", errorMessage: null },
    });

    return tx.renderJob.create({
      data: {
        projectId,
        userId: user.id,
        status: "pending",
        resolution,
        qualityPreset,
        includeWatermark,
        progress: 0,
      },
    });
  });

  if (process.env.WORKER_WEBHOOK_URL && process.env.WORKER_AUTH_SECRET) {
    fetch(`${process.env.WORKER_WEBHOOK_URL}/wakeup`, {
      method: "POST",
      headers: {
        "x-worker-secret": process.env.WORKER_AUTH_SECRET,
      },
    }).catch(() => {});
  }

  return NextResponse.json(
    {
      renderJob: {
        ...renderJob,
        outputSizeBytes: bigIntToNumber(renderJob.outputSizeBytes),
      },
    },
    { status: 201 }
  );
}
