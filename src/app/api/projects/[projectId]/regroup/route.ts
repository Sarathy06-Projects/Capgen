import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireSessionUser } from "@/lib/auth";
import {
  groupWordsIntoCaptions,
  type GroupingConfig,
  type WordTimestamp,
} from "@/lib/caption-engine";

const regroupSchema = z.object({
  strategy: z.enum([
    "single_word",
    "two_words",
    "three_words",
    "four_words",
    "sentence",
    "auto",
  ]),
  maxWords: z.number().int().min(1).max(15).default(4),
  maxCharsPerLine: z.number().int().min(10).max(60).default(28),
  maxDurationSeconds: z.number().min(0.8).max(8).default(2.8),
  pauseThresholdSeconds: z.number().min(0.15).max(2).default(0.45),
  safeAreaMarginPercent: z.number().min(4).max(20).default(8),
  resetToOriginalTranscript: z.boolean().default(false),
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
      transcriptionWords: {
        orderBy: { wordIndex: "asc" },
      },
    },
  });

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const body = await req.json();
  const parsed = regroupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid grouping config" },
      { status: 400 }
    );
  }

  const { resetToOriginalTranscript, ...groupingConfig } = parsed.data;

  const editedWords = project.transcriptionWords.filter(
    (w) => w.source === "EDITED"
  );
  const originalWords = project.transcriptionWords.filter(
    (w) => w.source === "ORIGINAL"
  );

  const sourceWords =
    resetToOriginalTranscript || editedWords.length === 0
      ? originalWords
      : editedWords;

  const wordTimestamps: WordTimestamp[] = sourceWords.map((w) => ({
    word: w.word,
    start: w.start,
    end: w.end,
    confidence: w.confidence,
    speaker: w.speaker,
  }));

  const groups = groupWordsIntoCaptions(wordTimestamps, {
    config: groupingConfig as GroupingConfig,
    aspectRatio: project.aspectRatio,
    videoDuration: project.duration,
  });

  await prisma.$transaction(async (tx) => {
    await tx.captionGroup.deleteMany({ where: { projectId } });
    if (groups.length > 0) {
      await tx.captionGroup.createMany({
        data: groups.map((g) => ({
          projectId,
          groupIndex: g.groupIndex,
          text: g.text,
          start: g.start,
          end: g.end,
          speaker: g.speaker ?? null,
          wordsJson: g.words as never,
        })),
      });
    }
  });

  const savedGroups = await prisma.captionGroup.findMany({
    where: { projectId },
    orderBy: { groupIndex: "asc" },
  });

  return NextResponse.json({ captionGroups: savedGroups });
}
