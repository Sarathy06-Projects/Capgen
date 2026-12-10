import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireSessionUser } from "@/lib/auth";
import { serializeProject } from "@/lib/serialization";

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
    },
  });

  if (!source) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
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
