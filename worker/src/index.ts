import fs from "node:fs/promises";
import path from "node:path";
import http from "node:http";
import os from "node:os";
import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { neonConfig } from "@neondatabase/serverless";
import ws from "ws";
import {
  probeMedia,
  extractThumbnail,
  extractNormalizedAudio,
  renderCaptionedVideo,
} from "./ffmpeg";
import { transcribeAudioWithDeepgram } from "./deepgram";
import { deleteFromR2, downloadFromR2, uploadToR2 } from "./r2";
import { groupWordsIntoCaptions } from "../../src/lib/caption-engine/grouper";
import { generateAssSubtitle } from "../../src/lib/caption-engine/ass-generator";
import { getDefaultCaptionConfig } from "../../src/lib/caption-engine/presets";
import { getPlanEntitlements } from "../../src/lib/plans";
import {
  isSourceVideoExpired,
  SOURCE_VIDEO_RETENTION_MS,
} from "../../src/lib/video-retention";
import type {
  CaptionGroupData,
  CaptionStyleConfig,
} from "../../src/lib/caption-engine/types";

neonConfig.webSocketConstructor = ws;
const prisma = process.env.DATABASE_URL
  ? new PrismaClient({
      adapter: new PrismaNeon({ connectionString: process.env.DATABASE_URL }),
    })
  : new PrismaClient();
const WORKER_ID = `worker-${os.hostname()}-${process.pid}`;
const TEMP_ROOT = process.env.WORKER_TEMP_DIR || path.join(os.tmpdir(), "capgen-worker");
const POLL_INTERVAL_MS = Number(process.env.WORKER_POLL_INTERVAL_MS || 3000);
const CONCURRENCY = Math.max(1, Number(process.env.WORKER_CONCURRENCY || 2));

let activeJobs = 0;
let sourceCleanupRunning = false;

function getPeriodKey(date = new Date()): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(
    2,
    "0"
  )}`;
}

async function reserveTranscriptionUsage(userId: string, durationSeconds: number) {
  const subscription = await prisma.subscription.findUnique({ where: { userId } });
  const now = new Date();
  const active =
    subscription &&
    (subscription.status === "ACTIVE" || subscription.status === "TRIALING") &&
    (!subscription.currentPeriodEnd || subscription.currentPeriodEnd > now);
  const entitlements = getPlanEntitlements(active ? subscription.planTier : "FREE");
  if (durationSeconds > entitlements.maxVideoDurationSeconds) {
    throw new Error(
      `Video duration exceeds your ${entitlements.name} plan limit of ${Math.round(entitlements.maxVideoDurationSeconds / 60)} minutes.`
    );
  }

  const minutes = Math.max(0.1, Number((durationSeconds / 60).toFixed(2)));
  const periodKey = getPeriodKey();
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
        lte: entitlements.monthlyTranscriptionMinutes - minutes,
      },
    },
    data: { transcriptionMinutes: { increment: minutes } },
  });
  if (reserved.count === 0) {
    throw new Error(
      `This video exceeds your remaining monthly transcription allowance on the ${entitlements.name} plan.`
    );
  }
  return { minutes, periodKey };
}

async function releaseTranscriptionUsage(
  userId: string,
  reservation: { minutes: number; periodKey: string }
) {
  await prisma.usageRecord.updateMany({
    where: {
      userId,
      periodKey: reservation.periodKey,
      transcriptionMinutes: { gte: reservation.minutes },
    },
    data: { transcriptionMinutes: { decrement: reservation.minutes } },
  });
}

async function ensureDir(dirPath: string): Promise<void> {
  await fs.mkdir(dirPath, { recursive: true });
}

async function cleanupDir(dirPath: string): Promise<void> {
  try {
    await fs.rm(dirPath, { recursive: true, force: true });
  } catch (err) {
    console.warn(`[worker] cleanup failed for ${dirPath}:`, err);
  }
}

async function claimNextTranscriptionJob() {
  const candidate = await prisma.transcriptionJob.findFirst({
    where: { status: "pending" },
    orderBy: { createdAt: "asc" },
  });
  if (!candidate) return null;

  const claimed = await prisma.transcriptionJob.updateMany({
    where: { id: candidate.id, status: "pending" },
    data: {
      status: "running",
      stage: "downloading",
      lockedAt: new Date(),
      lockedBy: WORKER_ID,
      startedAt: new Date(),
      attempts: { increment: 1 },
    },
  });

  if (claimed.count === 0) return null;
  return prisma.transcriptionJob.findUnique({
    where: { id: candidate.id },
    include: {
      project: {
        include: {
          captionConfiguration: true,
          mediaAssets: {
            where: { type: "ORIGINAL_VIDEO" },
            orderBy: { createdAt: "asc" },
            take: 1,
          },
        },
      },
    },
  });
}

async function claimNextRenderJob() {
  const pendingJobs = await prisma.renderJob.findMany({
    where: { status: "pending" },
    orderBy: { createdAt: "asc" },
    take: 100,
    include: {
      user: {
        select: {
          subscription: {
            select: { planTier: true, status: true, currentPeriodEnd: true },
          },
        },
      },
    },
  });
  const now = new Date();
  const priorityRank = (job: (typeof pendingJobs)[number]) => {
    const subscription = job.user.subscription;
    const active =
      subscription &&
      (subscription.status === "ACTIVE" || subscription.status === "TRIALING") &&
      (!subscription.currentPeriodEnd || subscription.currentPeriodEnd > now);
    if (!active) return 0;
    const entitlements = getPlanEntitlements(subscription.planTier);
    if (!entitlements.priorityQueue) return 0;
    return subscription.planTier === "AGENCY" ? 2 : 1;
  };
  const candidate = pendingJobs.sort(
    (a, b) => priorityRank(b) - priorityRank(a) ||
      a.createdAt.getTime() - b.createdAt.getTime()
  )[0];
  if (!candidate) return null;

  const claimed = await prisma.renderJob.updateMany({
    where: { id: candidate.id, status: "pending" },
    data: {
      status: "running",
      lockedAt: new Date(),
      lockedBy: WORKER_ID,
      startedAt: new Date(),
      attempts: { increment: 1 },
    },
  });

  if (claimed.count === 0) return null;
  return prisma.renderJob.findUnique({
    where: { id: candidate.id },
    include: {
      project: {
        include: {
          captionConfiguration: true,
          captionGroups: { orderBy: { groupIndex: "asc" } },
          mediaAssets: {
            where: { type: "ORIGINAL_VIDEO" },
            orderBy: { createdAt: "asc" },
            take: 1,
          },
        },
      },
    },
  });
}

async function processTranscriptionJob(
  job: NonNullable<Awaited<ReturnType<typeof claimNextTranscriptionJob>>>
) {
  const workDir = path.join(TEMP_ROOT, `tx-${job.id}`);
  await ensureDir(workDir);
  let usageReservation: { minutes: number; periodKey: string } | null = null;

  try {
    const project = job.project;
    if (!project.originalVideoKey) {
      throw new Error("Project has no originalVideoKey.");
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

    const videoPath = path.join(workDir, "input_video.mp4");
    const thumbPath = path.join(workDir, "thumbnail.jpg");
    const wavPath = path.join(workDir, "audio.wav");

    await downloadFromR2(project.originalVideoKey, videoPath);

    await prisma.transcriptionJob.update({
      where: { id: job.id },
      data: { stage: "inspecting_media" },
    });

    const meta = await probeMedia(videoPath);

    // Extract and upload thumbnail
    let thumbnailKey: string | null = null;
    try {
      await extractThumbnail(videoPath, thumbPath, meta.duration);
      thumbnailKey = `users/${project.userId}/projects/${project.id}/thumbnails/${Date.now()}-thumb.jpg`;
      const thumbBytes = await uploadToR2({
        r2Key: thumbnailKey,
        filePath: thumbPath,
        contentType: "image/jpeg",
      });
      await prisma.mediaAsset.create({
        data: {
          projectId: project.id,
          type: "THUMBNAIL",
          r2Key: thumbnailKey,
          mimeType: "image/jpeg",
          sizeBytes: BigInt(thumbBytes),
        },
      });
    } catch (thumbErr) {
      console.warn(`[worker] thumbnail extraction skipped:`, thumbErr);
    }

    await prisma.project.update({
      where: { id: project.id },
      data: {
        duration: meta.duration,
        width: meta.width,
        height: meta.height,
        fps: meta.fps,
        aspectRatio: meta.aspectRatio,
        hasAudio: meta.hasAudio,
        videoCodec: meta.videoCodec,
        ...(thumbnailKey ? { thumbnailKey } : {}),
        status: meta.hasAudio ? "extracting_audio" : "ready_for_editing",
      },
    });

    if (!meta.hasAudio) {
      await prisma.transcriptionJob.update({
        where: { id: job.id },
        data: {
          status: "completed",
          stage: "completed_no_audio",
          durationSeconds: meta.duration,
          completedAt: new Date(),
        },
      });
      return;
    }

    usageReservation = await reserveTranscriptionUsage(
      project.userId,
      meta.duration
    );

    await prisma.transcriptionJob.update({
      where: { id: job.id },
      data: { stage: "extracting_audio" },
    });

    await extractNormalizedAudio(videoPath, wavPath);

    await prisma.project.update({
      where: { id: project.id },
      data: { status: "transcribing" },
    });
    await prisma.transcriptionJob.update({
      where: { id: job.id },
      data: { stage: "transcribing" },
    });

    const dg = await transcribeAudioWithDeepgram({
      wavFilePath: wavPath,
      language: project.language,
      autoDetectLanguage: project.autoDetectLanguage,
    });

    await prisma.project.update({
      where: { id: project.id },
      data: {
        status: "generating_captions",
        detectedLanguage: dg.detectedLanguage,
      },
    });
    await prisma.transcriptionJob.update({
      where: { id: job.id },
      data: { stage: "generating_captions" },
    });

    const config =
      (project.captionConfiguration?.configJson as unknown as CaptionStyleConfig) ??
      getDefaultCaptionConfig();

    const groups = groupWordsIntoCaptions(dg.words, {
      config: config.grouping,
      aspectRatio: meta.aspectRatio,
      videoDuration: meta.duration,
    });

    await prisma.$transaction(async (tx) => {
      await tx.transcriptionWord.deleteMany({
        where: { projectId: project.id, source: "ORIGINAL" },
      });

      if (dg.words.length > 0) {
        await tx.transcriptionWord.createMany({
          data: dg.words.map((w, idx) => ({
            projectId: project.id,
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

      await tx.captionGroup.deleteMany({ where: { projectId: project.id } });
      if (groups.length > 0) {
        await tx.captionGroup.createMany({
          data: groups.map((g) => ({
            projectId: project.id,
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
        where: { id: project.id },
        data: { status: "ready_for_editing" },
      });

      await tx.transcriptionJob.update({
        where: { id: job.id },
        data: {
          status: "completed",
          stage: "completed",
          deepgramRequestId: dg.requestId,
          detectedLanguage: dg.detectedLanguage,
          confidence: dg.confidence,
          durationSeconds: meta.duration,
          completedAt: new Date(),
        },
      });
    });

    console.log(
      `[worker] TranscriptionJob ${job.id} completed (${dg.words.length} words, ${groups.length} groups).`
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Transcription failed";
    console.error(`[worker] TranscriptionJob ${job.id} failed:`, message);
    if (usageReservation) {
      await releaseTranscriptionUsage(job.userId, usageReservation);
    }

    const canRetry = job.attempts < job.maxAttempts;
    await prisma.$transaction([
      prisma.transcriptionJob.update({
        where: { id: job.id },
        data: {
          status: canRetry ? "pending" : "failed",
          stage: canRetry ? "retry_queued" : "failed",
          errorMessage: message,
          lockedAt: null,
          lockedBy: null,
        },
      }),
      ...(!canRetry
        ? [
            prisma.project.update({
              where: { id: job.projectId },
              data: { status: "failed", errorMessage: message },
            }),
          ]
        : []),
    ]);
  } finally {
    await cleanupDir(workDir);
  }
}

async function processRenderJob(
  job: NonNullable<Awaited<ReturnType<typeof claimNextRenderJob>>>
) {
  const workDir = path.join(TEMP_ROOT, `rx-${job.id}`);
  await ensureDir(workDir);

  try {
    const project = job.project;
    if (!project.originalVideoKey) {
      throw new Error("Project has no original video.");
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

    const inputPath = path.join(workDir, "input.mp4");
    const assPath = path.join(workDir, "captions.ass");
    const outputPath = path.join(workDir, "output.mp4");

    await downloadFromR2(project.originalVideoKey, inputPath);

    const meta = await probeMedia(inputPath);
    const config =
      (project.captionConfiguration?.configJson as unknown as CaptionStyleConfig) ??
      getDefaultCaptionConfig();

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

    const assContent = generateAssSubtitle(groups, config, {
      playResX: meta.width || 1080,
      playResY: meta.height || 1920,
      includeWatermark: job.includeWatermark,
      watermarkText: "CapGen.ai",
    });

    await fs.writeFile(assPath, assContent, "utf8");

    await renderCaptionedVideo({
      inputVideoPath: inputPath,
      assSubtitlePath: assPath,
      outputMp4Path: outputPath,
      sourceWidth: meta.width,
      sourceHeight: meta.height,
      durationSeconds: meta.duration,
      hasAudio: meta.hasAudio,
      resolution: job.resolution as "720p" | "1080p" | "original",
      qualityPreset: job.qualityPreset as "fast" | "balanced" | "high",
      onProgress: async (percent) => {
        await prisma.renderJob.update({
          where: { id: job.id },
          data: { progress: percent },
        });
      },
      shouldCancel: async () => {
        const latest = await prisma.renderJob.findUnique({
          where: { id: job.id },
          select: { status: true },
        });
        return latest?.status === "cancelled";
      },
    });

    // Verify rendered output with FFprobe before marking complete
    const outMeta = await probeMedia(outputPath);
    if (!outMeta.duration || outMeta.width <= 0 || outMeta.height <= 0) {
      throw new Error("Rendered video failed FFprobe output validation.");
    }

    const outputKey = `users/${project.userId}/projects/${project.id}/exports/${Date.now()}-${job.resolution}.mp4`;
    const sizeBytes = await uploadToR2({
      r2Key: outputKey,
      filePath: outputPath,
      contentType: "video/mp4",
    });

    const hadReservedExport = await prisma.$transaction(async (tx) => {
      await tx.renderJob.update({
        where: { id: job.id },
        data: {
          status: "completed",
          progress: 100,
          outputKey,
          outputSizeBytes: BigInt(sizeBytes),
          completedAt: new Date(),
        },
      });

      const exportReservation = await tx.exportRecord.findFirst({
        where: { renderJobId: job.id, userId: project.userId },
      });
      if (exportReservation) {
        await tx.exportRecord.update({
          where: { id: exportReservation.id },
          data: { r2Key: outputKey, sizeBytes: BigInt(sizeBytes) },
        });
      } else {
        await tx.exportRecord.create({
          data: {
            projectId: project.id,
            renderJobId: job.id,
            userId: project.userId,
            format: "MP4",
            resolution: job.resolution,
            r2Key: outputKey,
            sizeBytes: BigInt(sizeBytes),
          },
        });
      }

      await tx.mediaAsset.create({
        data: {
          projectId: project.id,
          type: "EXPORTED_VIDEO",
          r2Key: outputKey,
          mimeType: "video/mp4",
          sizeBytes: BigInt(sizeBytes),
          width: outMeta.width,
          height: outMeta.height,
          duration: outMeta.duration,
        },
      });

      await tx.project.update({
        where: { id: project.id },
        data: { status: "completed" },
      });
      return Boolean(exportReservation);
    });

    if (!hadReservedExport) {
      const periodKey = getPeriodKey();
      await prisma.usageRecord.upsert({
        where: { userId_periodKey: { userId: project.userId, periodKey } },
        create: { userId: project.userId, periodKey, exportsCount: 1 },
        update: { exportsCount: { increment: 1 } },
      });
    }

    console.log(
      `[worker] RenderJob ${job.id} completed (${sizeBytes} bytes).`
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Render failed";
    if (message === "JOB_CANCELLED") {
      console.log(`[worker] RenderJob ${job.id} cancelled.`);
      return;
    }

    console.error(`[worker] RenderJob ${job.id} failed:`, message);
    const canRetry = job.attempts < job.maxAttempts;

    await prisma.$transaction(async (tx) => {
      await tx.renderJob.update({
        where: { id: job.id },
        data: {
          status: canRetry ? "pending" : "failed",
          errorMessage: message,
          lockedAt: null,
          lockedBy: null,
        },
      });
      if (!canRetry) {
        const reservation = await tx.exportRecord.findFirst({
          where: { renderJobId: job.id, userId: job.userId, r2Key: null },
          select: { id: true, createdAt: true },
        });
        if (reservation) {
          await tx.exportRecord.delete({ where: { id: reservation.id } });
          await tx.usageRecord.updateMany({
            where: {
              userId: job.userId,
              periodKey: getPeriodKey(reservation.createdAt),
              exportsCount: { gt: 0 },
            },
            data: { exportsCount: { decrement: 1 } },
          });
        }
        await tx.project.update({
          where: { id: job.projectId },
          data: { status: "ready_for_editing", errorMessage: message },
        });
      }
    });
  } finally {
    await cleanupDir(workDir);
  }
}

async function recoverStaleLocks() {
  const cutoff = new Date(Date.now() - 15 * 60 * 1000);
  await prisma.transcriptionJob.updateMany({
    where: { status: "running", lockedAt: { lt: cutoff } },
    data: { status: "pending", lockedAt: null, lockedBy: null },
  });
  await prisma.renderJob.updateMany({
    where: { status: "running", lockedAt: { lt: cutoff } },
    data: { status: "pending", lockedAt: null, lockedBy: null },
  });
}

async function cleanupExpiredSourceVideos() {
  if (sourceCleanupRunning) return;
  sourceCleanupRunning = true;

  try {
    const expirationCutoff = new Date(Date.now() - SOURCE_VIDEO_RETENTION_MS);
    const expiredAssets = await prisma.mediaAsset.findMany({
      where: {
        type: "ORIGINAL_VIDEO",
        createdAt: { lte: expirationCutoff },
        project: { is: { originalVideoKey: { not: null } } },
      },
      orderBy: { createdAt: "asc" },
      take: 100,
      select: {
        r2Key: true,
        mimeType: true,
        sizeBytes: true,
        duration: true,
        width: true,
        height: true,
        createdAt: true,
        project: { select: { originalVideoKey: true } },
      },
    });

    const oldestAssetByKey = new Map<string, (typeof expiredAssets)[number]>();
    for (const asset of expiredAssets) {
      if (asset.project.originalVideoKey !== asset.r2Key) continue;
      if (!oldestAssetByKey.has(asset.r2Key)) {
        oldestAssetByKey.set(asset.r2Key, asset);
      }
    }

    for (const [r2Key, asset] of oldestAssetByKey) {
      try {
        await deleteFromR2(r2Key);

        const references = await prisma.project.findMany({
          where: { originalVideoKey: r2Key },
          select: {
            id: true,
            fileSize: true,
            mediaAssets: {
              where: { type: "ORIGINAL_VIDEO", r2Key },
              select: { id: true },
            },
          },
        });
        if (references.length === 0) continue;

        const missingMarkers = references.filter(
          (project) => project.mediaAssets.length === 0
        );
        await prisma.$transaction(async (tx) => {
          if (missingMarkers.length > 0) {
            await tx.mediaAsset.createMany({
              data: missingMarkers.map((project) => ({
                projectId: project.id,
                type: "ORIGINAL_VIDEO",
                r2Key,
                mimeType: asset.mimeType,
                sizeBytes: project.fileSize ?? asset.sizeBytes,
                duration: asset.duration,
                width: asset.width,
                height: asset.height,
                createdAt: asset.createdAt,
              })),
            });
          }

          await tx.project.updateMany({
            where: { originalVideoKey: r2Key },
            data: { originalVideoKey: null, fileSize: BigInt(0) },
          });
        });

        console.log(
          `[worker] Source video expired and deleted for ${references.length} project(s).`
        );
      } catch (err) {
        console.error(`[worker] Source video cleanup failed for ${r2Key}:`, err);
      }
    }
  } catch (err) {
    console.error("[worker] Source video expiration scan failed:", err);
  } finally {
    sourceCleanupRunning = false;
  }
}

async function pollOnce() {
  if (activeJobs >= CONCURRENCY) return;

  try {
    const txJob = await claimNextTranscriptionJob();
    if (txJob) {
      activeJobs++;
      processTranscriptionJob(txJob).finally(() => {
        activeJobs--;
      });
      return;
    }

    const rxJob = await claimNextRenderJob();
    if (rxJob) {
      activeJobs++;
      processRenderJob(rxJob).finally(() => {
        activeJobs--;
      });
    }
  } catch (err) {
    console.error("[worker] poll error:", err);
  }
}

function startHealthServer() {
  const port = Number(process.env.PORT || 8080);
  const server = http.createServer((req, res) => {
    if (req.url === "/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({ ok: true, workerId: WORKER_ID, activeJobs })
      );
      return;
    }

    if (req.url === "/wakeup" && req.method === "POST") {
      const secret = process.env.WORKER_AUTH_SECRET;
      if (secret && req.headers["x-worker-secret"] !== secret) {
        res.writeHead(401);
        res.end("Unauthorized");
        return;
      }
      pollOnce();
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ woken: true }));
      return;
    }

    res.writeHead(404);
    res.end("Not found");
  });

  server.listen(port, () => {
    console.log(`[worker] ${WORKER_ID} health server listening on :${port}`);
  });
}

process.on("unhandledRejection", (reason) => {
  console.error("[worker] unhandledRejection (continuing):", reason);
});

process.on("uncaughtException", (err) => {
  console.error("[worker] uncaughtException (continuing):", err);
});

async function main() {
  await ensureDir(TEMP_ROOT);
  await recoverStaleLocks();
  startHealthServer();
  console.log(
    `[worker] ${WORKER_ID} started (concurrency=${CONCURRENCY}, poll=${POLL_INTERVAL_MS}ms)`
  );
  setInterval(pollOnce, POLL_INTERVAL_MS);
  setInterval(recoverStaleLocks, 60_000);
  void cleanupExpiredSourceVideos();
  setInterval(cleanupExpiredSourceVideos, 60_000);
}

main().catch((err) => {
  console.error("[worker] fatal error:", err);
  process.exit(1);
});
