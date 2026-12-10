import { execFile, spawn } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs/promises";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
let ffmpegStaticPath: string | undefined;
let ffprobeStaticPath: string | undefined;
try {
  ffmpegStaticPath = require("ffmpeg-static");
  ffprobeStaticPath = require("ffprobe-static")?.path;
} catch {
  // Fallback to system ffmpeg/ffprobe (e.g. inside Docker container)
}

const execFileAsync = promisify(execFile);
const FFMPEG_BIN = process.env.FFMPEG_PATH || ffmpegStaticPath || "ffmpeg";
const FFPROBE_BIN = process.env.FFPROBE_PATH || ffprobeStaticPath || "ffprobe";

export interface MediaMetadata {
  duration: number;
  width: number;
  height: number;
  fps: number;
  aspectRatio: string;
  hasAudio: boolean;
  videoCodec: string;
  fileSize: number;
}

function computeAspectRatio(width: number, height: number): string {
  if (!width || !height) return "16:9";
  const ratio = width / height;
  if (Math.abs(ratio - 9 / 16) < 0.08) return "9:16";
  if (Math.abs(ratio - 16 / 9) < 0.08) return "16:9";
  if (Math.abs(ratio - 1) < 0.08) return "1:1";
  if (Math.abs(ratio - 4 / 5) < 0.08) return "4:5";

  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const d = gcd(width, height);
  return `${Math.round(width / d)}:${Math.round(height / d)}`;
}

function parseFrameRate(raw?: string): number {
  if (!raw) return 30;
  const parts = raw.split("/");
  if (parts.length === 2) {
    const num = Number(parts[0]);
    const den = Number(parts[1]);
    if (den > 0 && Number.isFinite(num / den)) {
      return Number((num / den).toFixed(2));
    }
  }
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : 30;
}

export async function probeMedia(filePath: string): Promise<MediaMetadata> {
  const { stdout } = await execFileAsync(
    FFPROBE_BIN,
    [
      "-v",
      "quiet",
      "-print_format",
      "json",
      "-show_format",
      "-show_streams",
      filePath,
    ],
    { maxBuffer: 10 * 1024 * 1024 }
  );

  const data = JSON.parse(stdout);
  const streams: Array<Record<string, unknown>> = data.streams ?? [];
  const videoStream = streams.find((s) => s.codec_type === "video");
  const audioStream = streams.find((s) => s.codec_type === "audio");

  if (!videoStream) {
    throw new Error("No valid video stream found in uploaded file.");
  }

  const width = Number(videoStream.width ?? 0);
  const height = Number(videoStream.height ?? 0);
  const duration = Number(
    data.format?.duration ?? videoStream.duration ?? 0
  );
  const stat = await fs.stat(filePath);

  if (!Number.isFinite(duration) || duration <= 0) {
    throw new Error("Could not determine valid video duration.");
  }

  return {
    duration: Number(duration.toFixed(2)),
    width,
    height,
    fps: parseFrameRate(
      (videoStream.avg_frame_rate as string | undefined) ??
        (videoStream.r_frame_rate as string | undefined)
    ),
    aspectRatio: computeAspectRatio(width, height),
    hasAudio: Boolean(audioStream),
    videoCodec: String(videoStream.codec_name ?? "unknown"),
    fileSize: stat.size,
  };
}

export async function extractThumbnail(
  videoPath: string,
  outputPath: string,
  duration: number
): Promise<void> {
  const seekTime = Math.min(1.5, Math.max(0.1, duration * 0.25));
  await execFileAsync(
    FFMPEG_BIN,
    [
      "-y",
      "-ss",
      seekTime.toFixed(2),
      "-i",
      videoPath,
      "-vframes",
      "1",
      "-vf",
      "scale='min(720,iw)':-2",
      "-q:v",
      "3",
      outputPath,
    ],
    { timeout: 60_000 }
  );
}

export async function extractNormalizedAudio(
  videoPath: string,
  outputWavPath: string
): Promise<void> {
  await execFileAsync(
    FFMPEG_BIN,
    [
      "-y",
      "-i",
      videoPath,
      "-vn",
      "-ac",
      "1",
      "-ar",
      "16000",
      "-af",
      "loudnorm=I=-16:TP=-1.5:LRA=11",
      "-c:a",
      "pcm_s16le",
      outputWavPath,
    ],
    { timeout: 300_000 }
  );
}

function escapeFilterPath(filePath: string): string {
  return filePath
    .replace(/\\/g, "/")
    .replace(/:/g, "\\:")
    .replace(/'/g, "\\'");
}

export interface RenderOptions {
  inputVideoPath: string;
  assSubtitlePath: string;
  outputMp4Path: string;
  sourceWidth: number;
  sourceHeight: number;
  durationSeconds: number;
  hasAudio: boolean;
  resolution: "720p" | "1080p" | "original";
  qualityPreset: "fast" | "balanced" | "high";
  onProgress: (percent: number) => Promise<void>;
  shouldCancel: () => Promise<boolean>;
}

export async function renderCaptionedVideo(
  options: RenderOptions
): Promise<void> {
  const {
    inputVideoPath,
    assSubtitlePath,
    outputMp4Path,
    sourceWidth,
    sourceHeight,
    durationSeconds,
    hasAudio,
    resolution,
    qualityPreset,
    onProgress,
    shouldCancel,
  } = options;

  const escapedAss = escapeFilterPath(assSubtitlePath);
  const filters: string[] = [`ass='${escapedAss}'`];

  // Preserve original aspect ratio without stretching
  if (resolution === "720p") {
    if (sourceWidth >= sourceHeight) {
      filters.push("scale=-2:'min(720,ih)'");
    } else {
      filters.push("scale='min(720,iw)':-2");
    }
  } else if (resolution === "1080p") {
    if (sourceWidth >= sourceHeight) {
      filters.push("scale=-2:'min(1080,ih)'");
    } else {
      filters.push("scale='min(1080,iw)':-2");
    }
  }

  const presetMap = {
    fast: { preset: "veryfast", crf: "23" },
    balanced: { preset: "medium", crf: "20" },
    high: { preset: "slow", crf: "17" },
  }[qualityPreset];

  const args = [
    "-y",
    "-i",
    inputVideoPath,
    "-vf",
    filters.join(","),
    "-c:v",
    "libx264",
    "-preset",
    presetMap.preset,
    "-crf",
    presetMap.crf,
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    ...(hasAudio ? ["-c:a", "aac", "-b:a", "192k"] : ["-an"]),
    "-progress",
    "pipe:1",
    "-nostats",
    outputMp4Path,
  ];

  await new Promise<void>((resolve, reject) => {
    const proc = spawn(FFMPEG_BIN, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stderrLog = "";
    let lastReported = 0;

    const cancelCheckTimer = setInterval(async () => {
      try {
        if (await shouldCancel()) {
          proc.kill("SIGTERM");
          reject(new Error("JOB_CANCELLED"));
        }
      } catch {
        // Ignore transient DB check errors
      }
    }, 3000);

    proc.stdout.on("data", async (chunk: Buffer) => {
      const text = chunk.toString("utf8");
      const match = text.match(/out_time_us=(\d+)/);
      if (match && durationSeconds > 0) {
        const outSec = Number(match[1]) / 1_000_000;
        const pct = Math.min(
          98,
          Math.max(1, Math.round((outSec / durationSeconds) * 100))
        );
        if (pct - lastReported >= 4) {
          lastReported = pct;
          onProgress(pct).catch(() => {});
        }
      }
    });

    proc.stderr.on("data", (chunk: Buffer) => {
      stderrLog = (stderrLog + chunk.toString("utf8")).slice(-4000);
    });

    proc.on("error", (err) => {
      clearInterval(cancelCheckTimer);
      reject(err);
    });

    proc.on("close", (code) => {
      clearInterval(cancelCheckTimer);
      if (code === 0) {
        resolve();
      } else {
        reject(
          new Error(`FFmpeg exited with code ${code}: ${stderrLog.slice(-500)}`)
        );
      }
    });
  });
}
