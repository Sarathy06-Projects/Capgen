import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireSessionUser } from "@/lib/auth";
import { serializeProject } from "@/lib/serialization";
import { getUserEntitlementSummary } from "@/lib/entitlements";
import { CAPTION_PRESETS } from "@/lib/caption-engine";

export async function POST(
  _req: Request,
  context: { params: Promise<{ projectId: string }> }
) {
  const user = await requireSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { projectId } = await context.params;
  const source = await prisma.project.findFirst({
    where: { id: projectId, userId: user.id },
    include: {
      captionConfiguration: true,
      captionGroups: { orderBy: { groupIndex: "asc" } },
      transcriptionWords: { orderBy: [{ source: "asc" }, { wordIndex: "asc" }] },
      mediaAssets: {
        where: { type: "ORIGINAL_VIDEO" },
        orderBy: { createdAt: "asc" },
        take: 1,
      },
    },
  });

  if (!source) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const quota = await getUserEntitlementSummary(user.id);
  if (quota.usage.projectCount >= quota.entitlements.maxProjects) {
    return NextResponse.json(
      { error: `Project limit reached (${quota.entitlements.maxProjects} on ${quota.entitlements.name}).` },
      { status: 403 }
    );
  }
  const sourcePresetId =
    source.captionConfiguration?.presetId ?? source.activePresetId;
  const sourcePreset = CAPTION_PRESETS.find(
    (preset) => preset.slug === sourcePresetId
  );
  if (sourcePreset?.isPro && !quota.entitlements.allowAllPresets) {
    return NextResponse.json(
      { error: "This project uses a paid caption preset. Upgrade to duplicate it." },
      { status: 403 }
    );
  }

  const copy = await prisma.$transaction(async (tx) => {
    const created = await tx.project.create({
      data: {
        userId: user.id,
        title: `${source.title} (Copy)`,
        status: source.captionGroups.length > 0 ? "ready_for_editing" : source.status,
        language: source.language,
        detectedLanguage: source.detectedLanguage,
        autoDetectLanguage: source.autoDetectLanguage,
        duration: source.duration,
        width: source.width,
        height: source.height,
        fps: source.fps,
        aspectRatio: source.aspectRatio,
        hasAudio: source.hasAudio,
        fileSize: source.fileSize,
        videoCodec: source.videoCodec,
        originalVideoKey: source.originalVideoKey,
        thumbnailKey: source.thumbnailKey,
        audioKey: source.audioKey,
        activePresetId: source.activePresetId,
      },
    });

    const originalVideoAsset = source.mediaAssets[0];
    if (originalVideoAsset) {
      await tx.mediaAsset.create({
        data: {
          projectId: created.id,
          type: "ORIGINAL_VIDEO",
          r2Key: originalVideoAsset.r2Key,
          mimeType: originalVideoAsset.mimeType,
          sizeBytes: originalVideoAsset.sizeBytes,
          duration: originalVideoAsset.duration,
          width: originalVideoAsset.width,
          height: originalVideoAsset.height,
          metadataJson: originalVideoAsset.metadataJson as never,
          createdAt: originalVideoAsset.createdAt,
        },
      });
    }

    if (source.captionConfiguration) {
      await tx.captionConfiguration.create({
        data: {
          projectId: created.id,
          presetId: source.captionConfiguration.presetId,
          configJson: source.captionConfiguration.configJson as never,
        },
      });
    }

    if (source.transcriptionWords.length > 0) {
      await tx.transcriptionWord.createMany({
        data: source.transcriptionWords.map((w) => ({
          projectId: created.id,
          source: w.source,
          wordIndex: w.wordIndex,
          word: w.word,
          start: w.start,
          end: w.end,
          confidence: w.confidence,
          speaker: w.speaker,
        })),
      });
    }

    if (source.captionGroups.length > 0) {
      await tx.captionGroup.createMany({
        data: source.captionGroups.map((g) => ({
          projectId: created.id,
          groupIndex: g.groupIndex,
          text: g.text,
          start: g.start,
          end: g.end,
          speaker: g.speaker,
          wordsJson: g.wordsJson as never,
        })),
      });
    }

    return created;
  });

  return NextResponse.json({ project: serializeProject(copy) }, { status: 201 });
}
