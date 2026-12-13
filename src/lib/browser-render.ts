"use client";

import {
  generateAssSubtitle,
  type CaptionGroupData,
  type CaptionStyleConfig,
} from "@/lib/caption-engine";

interface FFmpegInstance {
  loaded: boolean;
  load(config: {
    coreURL: string;
    wasmURL: string;
    classWorkerURL?: string;
  }): Promise<boolean>;
  on(event: "progress", cb: (e: { progress: number }) => void): void;
  off(event: "progress", cb: (e: { progress: number }) => void): void;
  writeFile(path: string, data: Uint8Array): Promise<boolean>;
  readFile(path: string): Promise<Uint8Array | string>;
  deleteFile(path: string): Promise<boolean>;
  createDir(path: string): Promise<boolean>;
  exec(args: string[]): Promise<number>;
}

declare global {
  interface Window {
    FFmpegWASM?: {
      FFmpeg: new () => FFmpegInstance;
    };
  }
}

let ffmpegInstance: FFmpegInstance | null = null;
let loadedFontBytes: Uint8Array | null = null;
let loadedTamilFontBytes: Uint8Array | null = null;

async function toBlobURL(url: string, mimeType: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to fetch ${url} (${res.status})`);
  }
  const buf = await res.arrayBuffer();
  const blob = new Blob([buf], { type: mimeType });
  return URL.createObjectURL(blob);
}

async function loadFFmpegScript(): Promise<void> {
  if (typeof window !== "undefined" && window.FFmpegWASM?.FFmpeg) {
    return;
  }

  await new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-capgen-ffmpeg="true"]'
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener(
        "error",
        () => reject(new Error("Failed to load FFmpeg script")),
        { once: true }
      );
      return;
    }

    const script = document.createElement("script");
    script.src = "/ffmpeg/ffmpeg.js";
    script.async = true;
    script.dataset.capgenFfmpeg = "true";
    script.onload = () => resolve();
    script.onerror = () =>
      reject(new Error("Failed to load FFmpeg WebAssembly wrapper."));
    document.head.appendChild(script);
  });
}

async function getFFmpeg(
  onStatus: (msg: string) => void
): Promise<FFmpegInstance> {
  if (ffmpegInstance && ffmpegInstance.loaded) {
    return ffmpegInstance;
  }

  onStatus("Loading FFmpeg WebAssembly engine...");
  await loadFFmpegScript();

  const FFmpegCtor = window.FFmpegWASM?.FFmpeg;
  if (!FFmpegCtor) {
    throw new Error("FFmpegWASM failed to initialize in browser.");
  }

  const ffmpeg = new FFmpegCtor();
  const coreBase = "/ffmpeg";

  await ffmpeg.load({
    coreURL: await toBlobURL(`${coreBase}/ffmpeg-core.js`, "text/javascript"),
    wasmURL: await toBlobURL(`${coreBase}/ffmpeg-core.wasm`, "application/wasm"),
  });

  ffmpegInstance = ffmpeg;
  return ffmpeg;
}

async function getFontBytes(): Promise<Uint8Array | null> {
  if (loadedFontBytes) return loadedFontBytes;
  const fontUrls = [
    "https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/inter/Inter%5Bopsz%2Cwght%5D.ttf",
    "https://cdn.jsdelivr.net/gh/googlefonts/noto-fonts@main/hinted/ttf/NotoSans/NotoSans-Bold.ttf",
  ];
  for (const url of fontUrls) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        loadedFontBytes = new Uint8Array(await res.arrayBuffer());
        return loadedFontBytes;
      }
    } catch {
      // Try next mirror
    }
  }
  return null;
}

async function getTamilFontBytes(): Promise<Uint8Array | null> {
  if (loadedTamilFontBytes) return loadedTamilFontBytes;
  const url =
    "https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/notosanstamil/NotoSansTamil%5Bwdth%2Cwght%5D.ttf";
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    loadedTamilFontBytes = new Uint8Array(await res.arrayBuffer());
    return loadedTamilFontBytes;
  } catch {
    return null;
  }
}

export interface BrowserRenderParams {
  videoUrl: string;
  groups: CaptionGroupData[];
  config: CaptionStyleConfig;
  width: number;
  height: number;
  resolution: "720p" | "1080p" | "original";
  qualityPreset: "fast" | "balanced" | "high";
  includeWatermark: boolean;
  onProgress: (percent: number) => void;
  onStatus: (message: string) => void;
}

export async function renderVideoInBrowser(
  params: BrowserRenderParams
): Promise<Blob> {
  const {
    videoUrl,
    groups,
    config,
    width,
    height,
    resolution,
    qualityPreset,
    includeWatermark,
    onProgress,
    onStatus,
  } = params;

  const ffmpeg = await getFFmpeg(onStatus);

  const progressHandler = ({ progress }: { progress: number }) => {
    const pct = Math.min(99, Math.max(1, Math.round(progress * 100)));
    onProgress(pct);
  };
  ffmpeg.on("progress", progressHandler);

  try {
    onStatus("Downloading source video...");
    const videoRes = await fetch(videoUrl);
    if (!videoRes.ok) {
      throw new Error(`Failed to download source video (${videoRes.status}).`);
    }
    const videoBytes = new Uint8Array(await videoRes.arrayBuffer());
    await ffmpeg.writeFile("input.mp4", videoBytes);

    onStatus("Preparing subtitle & font assets...");
    const assContent = generateAssSubtitle(groups, config, {
      playResX: width || 1080,
      playResY: height || 1920,
      includeWatermark,
      watermarkText: "CapGen.ai",
    });
    await ffmpeg.writeFile(
      "captions.ass",
      new TextEncoder().encode(assContent)
    );

    const fontBytes = await getFontBytes();
    const needsTamilFont = groups.some(
      (group) =>
        /[\u0B80-\u0BFF]/u.test(group.text) ||
        group.words?.some((word) => /[\u0B80-\u0BFF]/u.test(word.word))
    );
    const tamilFontBytes = needsTamilFont ? await getTamilFontBytes() : null;
    let vfFilter = "subtitles=captions.ass";
    if (needsTamilFont && !tamilFontBytes) {
      throw new Error("Could not load the Tamil font required to render these captions. Please retry the export.");
    }
    if (fontBytes || tamilFontBytes) {
      try {
        await ffmpeg.createDir("/fonts");
      } catch {
        // Directory may already exist
      }
      if (fontBytes) await ffmpeg.writeFile("/fonts/Default.ttf", fontBytes);
      if (tamilFontBytes) await ffmpeg.writeFile("/fonts/NotoSansTamil.ttf", tamilFontBytes);
      vfFilter = "subtitles=captions.ass:fontsdir=/fonts";
    }

    const filters = [vfFilter];
    if (resolution === "720p") {
      filters.push(
        width >= height ? "scale=-2:'min(720,ih)'" : "scale='min(720,iw)':-2"
      );
    } else if (resolution === "1080p") {
      filters.push(
        width >= height ? "scale=-2:'min(1080,ih)'" : "scale='min(1080,iw)':-2"
      );
    }

    const crf =
      qualityPreset === "high"
        ? "18"
        : qualityPreset === "balanced"
          ? "21"
          : "24";

    onStatus("Rendering captions in browser...");
    const exitCode = await ffmpeg.exec([
      "-y",
      "-i",
      "input.mp4",
      "-vf",
      filters.join(","),
      "-c:v",
      "libx264",
      "-preset",
      "ultrafast",
      "-crf",
      crf,
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "copy",
      "output.mp4",
    ]);

    if (exitCode !== 0) {
      throw new Error(`Browser FFmpeg exited with code ${exitCode}.`);
    }

    onStatus("Finalizing MP4 download...");
    const outData = await ffmpeg.readFile("output.mp4");
    onProgress(100);

    const bytes =
      outData instanceof Uint8Array
        ? outData
        : new TextEncoder().encode(outData);
    return new Blob([new Uint8Array(bytes)], { type: "video/mp4" });
  } finally {
    ffmpeg.off("progress", progressHandler);
    await Promise.allSettled([
      ffmpeg.deleteFile("input.mp4"),
      ffmpeg.deleteFile("captions.ass"),
      ffmpeg.deleteFile("output.mp4"),
    ]);
  }
}
