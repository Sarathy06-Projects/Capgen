import { prisma } from "@/lib/db";
import { createSignedDownloadUrl, isR2Configured } from "@/lib/r2";
import {
  groupWordsIntoCaptions,
  getDefaultCaptionConfig,
  type CaptionStyleConfig,
  type WordTimestamp,
} from "@/lib/caption-engine";
import {
  recordTranscriptionUsage,
  releaseTranscriptionUsage,
} from "@/lib/entitlements";
import { getCurrentPeriodKey } from "@/lib/plans";
import { isSourceVideoExpired } from "@/lib/video-retention";

export async function runInstantTranscription(
  projectId: string,
  jobId?: string
): Promise<{ processed: boolean; status: string; wordCount?: number; error?: string }> {
  const apiKey = process.env.DEEPGRAM_API_KEY;
  if (!apiKey || !isR2Configured()) {
    return { processed: false, status: "skipped_missing_config" };
  }

  const candidate = await prisma.transcriptionJob.findFirst({
    where: {
      projectId,
      ...(jobId ? { id: jobId } : {}),
      status: "pending",
    },
    orderBy: { createdAt: "asc" },
  });

  if (!candidate) {
    return { processed: false, status: "no_pending_job" };
  }

  const claimed = await prisma.transcriptionJob.updateMany({
    where: { id: candidate.id, status: "pending" },
    data: {
      status: "running",
      stage: "transcribing",
      lockedAt: new Date(),
      lockedBy: "vercel-instant",
      startedAt: new Date(),
      attempts: { increment: 1 },
    },
  });

  if (claimed.count === 0) {
    return { processed: false, status: "already_claimed" };
  }

  let reservedDurationSeconds = 0;
  let projectUserId: string | null = null;
  const usagePeriodKey = getCurrentPeriodKey();

  try {
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: {
        captionConfiguration: true,
        mediaAssets: {
          where: { type: "ORIGINAL_VIDEO" },
          orderBy: { createdAt: "asc" },
          take: 1,
        },
      },
    });

    if (!project || !project.originalVideoKey) {
      throw new Error("Project or original video key not found.");
    }
    const originalVideoAsset = project.mediaAssets.find(
      (asset) => asset.r2Key === project.originalVideoKey
    );
    if (
      originalVideoAsset &&
      isSourceVideoExpired(originalVideoAsset.createdAt)
    ) {
      throw new Error("The original video expired and was removed after 6 hours.");
    }
    projectUserId = project.userId;

    await prisma.project.update({
      where: { id: projectId },
      data: { status: "transcribing", errorMessage: null },
    });

    const signedVideoUrl = await createSignedDownloadUrl({
      key: project.originalVideoKey,
      expiresInSeconds: 900,
    });

    const query = new URLSearchParams({
      model: project.autoDetectLanguage
        ? "nova-3"
        : project.language === "ta"
          ? "nova-3-general"
          : "nova-2",
      smart_format: "true",
      punctuate: "true",
      diarize: "true",
      utterances: "true",
    });

    if (project.autoDetectLanguage) {
      query.set("language", "multi");
    } else if (project.language) {
      query.set("language", project.language);
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 45_000);

    let dgRes: Response;
    try {
      dgRes = await fetch(
        `https://api.deepgram.com/v1/listen?${query.toString()}`,
        {
          method: "POST",
          headers: {
            Authorization: `Token ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ url: signedVideoUrl }),
          signal: controller.signal,
        }
      );
    } finally {
      clearTimeout(timeout);
    }

    if (!dgRes.ok) {
      const errText = await dgRes.text();
      throw new Error(
        `Deepgram API error (${dgRes.status}): ${errText.slice(0, 300)}`
      );
    }

    const data = await dgRes.json();
    const channel = data?.results?.channels?.[0];
    const alternative = channel?.alternatives?.[0];
    const durationSeconds = Number(
      (data?.metadata?.duration ?? project.duration ?? 0).toFixed(2)
    );
    const detectedLanguage =
      alternative?.languages?.[0] ??
      channel?.detected_language ??
      (project.autoDetectLanguage ? "unknown" : project.language ?? "en");
    const confidence = Number((alternative?.confidence ?? 0).toFixed(3));

    if (durationSeconds > 0) {
      await recordTranscriptionUsage(project.userId, durationSeconds);
      reservedDurationSeconds = durationSeconds;
    }

    const rawWords: Array<{
      word?: string;
      punctuated_word?: string;
      start?: number;
      end?: number;
      confidence?: number;
      speaker?: number;
    }> = alternative?.words ?? [];

    const words: WordTimestamp[] = rawWords
      .map((w) => ({
        word: (w.punctuated_word || w.word || "").trim(),
        start: Number((w.start ?? 0).toFixed(3)),
        end: Number((w.end ?? (w.start ?? 0) + 0.1).toFixed(3)),
        confidence: Number((w.confidence ?? 1).toFixed(3)),
        speaker: typeof w.speaker === "number" ? w.speaker : null,
      }))
      .filter((w) => w.word.length > 0);

    const config =
      (project.captionConfiguration?.configJson as unknown as CaptionStyleConfig) ??
      getDefaultCaptionConfig();

    const groups = groupWordsIntoCaptions(words, {
      config: config.grouping,
      aspectRatio: project.aspectRatio,
      videoDuration: durationSeconds > 0 ? durationSeconds : null,
    });

    await prisma.$transaction(async (tx) => {
      await tx.transcriptionWord.deleteMany({
        where: { projectId, source: "ORIGINAL" },
      });

      if (words.length > 0) {
        await tx.transcriptionWord.createMany({
          data: words.map((w, idx) => ({
            projectId,
            source: "ORIGINAL",
            wordIndex: idx,
            word: w.word,
            start: w.start,
            end: w.end,
            confidence: w.confidence,
            speaker: w.speaker ?? null,
          })),
        });
      }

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

      await tx.project.update({
        where: { id: projectId },
        data: {
          status: "ready_for_editing",
          detectedLanguage,
          ...(durationSeconds > 0 && !project.duration
            ? { duration: durationSeconds }
            : {}),
        },
      });

      await tx.transcriptionJob.update({
        where: { id: candidate.id },
        data: {
          status: "completed",
          stage: "completed",
          deepgramRequestId: data?.metadata?.request_id ?? null,
          detectedLanguage,
          confidence,
          durationSeconds,
          completedAt: new Date(),
        },
      });
    });

    return {
      processed: true,
      status: "completed",
      wordCount: words.length,
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Instant transcription failed";
    if (reservedDurationSeconds > 0 && projectUserId) {
      await releaseTranscriptionUsage(
        projectUserId,
        reservedDurationSeconds,
        usagePeriodKey
      );
    }
    await prisma.$transaction([
      prisma.transcriptionJob.update({
        where: { id: candidate.id },
        data: {
          status: "failed",
          stage: "failed",
          errorMessage: message,
          lockedAt: null,
          lockedBy: null,
        },
      }),
      prisma.project.update({
        where: { id: projectId },
        data: { status: "failed", errorMessage: message },
      }),
    ]);

    return { processed: false, status: "failed", error: message };
  }
}
