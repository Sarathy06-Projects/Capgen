import type { CaptionGroupData, CaptionStyleConfig } from "./types";
import { generateAssSubtitle } from "./ass-generator";

function formatSrtTime(seconds: number): string {
  const safe = Math.max(0, seconds);
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const millis = Math.floor((safe - Math.floor(safe)) * 1000);

  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(
    2,
    "0"
  )}:${String(secs).padStart(2, "0")},${String(millis).padStart(3, "0")}`;
}

function formatVttTime(seconds: number): string {
  const safe = Math.max(0, seconds);
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const millis = Math.floor((safe - Math.floor(safe)) * 1000);

  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(
    2,
    "0"
  )}:${String(secs).padStart(2, "0")}.${String(millis).padStart(3, "0")}`;
}

export function generateSrtSubtitle(groups: CaptionGroupData[]): string {
  return groups
    .map((g, idx) => {
      const start = formatSrtTime(g.start);
      const end = formatSrtTime(g.end);
      return `${idx + 1}\n${start} --> ${end}\n${g.text}\n`;
    })
    .join("\n");
}

export function generateVttSubtitle(groups: CaptionGroupData[]): string {
  const cues = groups
    .map((g, idx) => {
      const start = formatVttTime(g.start);
      const end = formatVttTime(g.end);
      return `${idx + 1}\n${start} --> ${end}\n${g.text}\n`;
    })
    .join("\n");

  return `WEBVTT\n\n${cues}`;
}

export function exportSubtitleByFormat(params: {
  format: "SRT" | "VTT" | "ASS";
  groups: CaptionGroupData[];
  config: CaptionStyleConfig;
  width?: number;
  height?: number;
}): { content: string; mimeType: string; extension: string } {
  switch (params.format) {
    case "SRT":
      return {
        content: generateSrtSubtitle(params.groups),
        mimeType: "application/x-subrip; charset=utf-8",
        extension: "srt",
      };
    case "VTT":
      return {
        content: generateVttSubtitle(params.groups),
        mimeType: "text/vtt; charset=utf-8",
        extension: "vtt",
      };
    case "ASS":
      return {
        content: generateAssSubtitle(params.groups, params.config, {
          playResX: params.width ?? 1080,
          playResY: params.height ?? 1920,
        }),
        mimeType: "text/x-ssa; charset=utf-8",
        extension: "ass",
      };
  }
}
