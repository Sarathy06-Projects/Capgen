"use client";

import type { CSSProperties } from "react";
import type {
  CaptionGroupData,
  CaptionStyleConfig,
} from "@/lib/caption-engine/types";

interface CaptionOverlayProps {
  group: CaptionGroupData | null;
  config: CaptionStyleConfig;
  currentTime: number;
  containerHeight: number;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "0").slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16) || 0;
  const g = parseInt(full.slice(2, 4), 16) || 0;
  const b = parseInt(full.slice(4, 6), 16) || 0;
  return `rgba(${r}, ${g}, ${b}, ${Math.max(0, Math.min(1, alpha))})`;
}

export function CaptionOverlay({
  group,
  config,
  currentTime,
  containerHeight,
}: CaptionOverlayProps) {
  if (!group) return null;

  const scale = Math.max(0.28, (containerHeight || 480) / 1080);
  const fontSizePx = Math.max(13, Math.round(config.fontSize * scale));
  const outlinePx = Math.max(0, config.outlineWidth * scale);
  const shadowBlurPx = Math.max(0, config.shadowBlur * scale);
  const shadowOffsetYPx = Math.max(0, config.shadowOffsetY * scale);
  const glowPx = Math.max(0, config.glowIntensity * scale);

  const safeMarginPct = config.grouping?.safeAreaMarginPercent ?? 8;

  const verticalStyle: CSSProperties =
    config.position === "top"
      ? { top: "10%" }
      : config.position === "center"
        ? { top: "50%", transform: "translateY(-50%)" }
        : config.position === "custom"
          ? { top: `${config.customYPercent}%`, transform: "translateY(-50%)" }
          : { bottom: "10%" };

  const justifyClass =
    config.alignment === "left"
      ? "justify-start text-left"
      : config.alignment === "right"
        ? "justify-end text-right"
        : "justify-center text-center";

  const hasBg = config.backgroundMode !== "none" && config.backgroundOpacity > 0;
  const bgStyle: CSSProperties = hasBg
    ? {
        backgroundColor: hexToRgba(
          config.backgroundColor,
          config.backgroundOpacity
        ),
        borderRadius:
          config.backgroundMode === "rounded"
            ? `${Math.round(config.backgroundRadius * scale)}px`
            : config.backgroundMode === "solid"
              ? "2px"
              : `${Math.round(6 * scale)}px`,
        padding: `${Math.max(3, Math.round(config.backgroundPaddingY * scale))}px ${Math.max(
          6,
          Math.round(config.backgroundPaddingX * scale)
        )}px`,
      }
    : {};

  const shadows: string[] = [];
  if (outlinePx > 0) {
    const o = outlinePx.toFixed(1);
    const oc = config.outlineColor;
    shadows.push(
      `-${o}px -${o}px 0 ${oc}`,
      `${o}px -${o}px 0 ${oc}`,
      `-${o}px ${o}px 0 ${oc}`,
      `${o}px ${o}px 0 ${oc}`,
      `0 -${o}px 0 ${oc}`,
      `0 ${o}px 0 ${oc}`,
      `-${o}px 0 0 ${oc}`,
      `${o}px 0 0 ${oc}`
    );
  }
  if (shadowBlurPx > 0 || shadowOffsetYPx > 0) {
    shadows.push(
      `0 ${shadowOffsetYPx.toFixed(1)}px ${shadowBlurPx.toFixed(1)}px ${config.shadowColor}`
    );
  }
  if (glowPx > 0) {
    shadows.push(`0 0 ${glowPx.toFixed(1)}px ${config.glowColor}`);
  }

  const animationNameMap: Record<string, string | undefined> = {
    pop_in: "capgen-pop-in 180ms cubic-bezier(0.22, 1, 0.36, 1) both",
    bounce: "capgen-bounce 240ms cubic-bezier(0.22, 1, 0.36, 1) both",
    fade_in: "capgen-fade-in 180ms ease-out both",
    fade_out: `capgen-fade-out 200ms ease-in ${Math.max(
      0,
      (group.end - group.start) * 1000 - 200
    )}ms both`,
    scale_up: "capgen-scale-up 180ms ease-out both",
    slide_up: "capgen-slide-up 180ms ease-out both",
    slide_down: "capgen-slide-down 180ms ease-out both",
  };

  const words =
    group.words && group.words.length > 0
      ? group.words
      : [
          {
            word: group.text,
            start: group.start,
            end: group.end,
            confidence: 1,
          },
        ];

  return (
    <div
      key={group.id ?? `${group.groupIndex}-${group.start}`}
      className={`pointer-events-none absolute inset-x-0 flex ${justifyClass}`}
      style={{
        ...verticalStyle,
        paddingLeft: `${safeMarginPct}%`,
        paddingRight: `${safeMarginPct}%`,
      }}
    >
      <div
        style={{
          fontFamily: `${config.fontFamily}, "Noto Sans Tamil", "Nirmala UI", sans-serif`,
          fontSize: `${fontSizePx}px`,
          fontWeight: config.fontWeight,
          fontStyle: config.italic ? "italic" : "normal",
          textTransform: config.uppercase ? "uppercase" : "none",
          letterSpacing: `${config.letterSpacing}px`,
          lineHeight: config.lineHeight,
          color: config.textColor,
          textShadow: shadows.join(", "),
          animation: animationNameMap[config.animation],
          ...bgStyle,
        }}
        className="max-w-full break-words leading-tight select-none"
      >
        {words.map((w, idx) => {
          const isActive =
            currentTime >= w.start && currentTime <= w.end;
          const isPassed = currentTime >= w.start;

          if (config.animation === "typewriter" && !isPassed && idx > 0) {
            return (
              <span key={idx} className="opacity-0">
                {w.word}
                {idx < words.length - 1 ? " " : ""}
              </span>
            );
          }

          let wordColor = config.textColor;
          if (config.animation === "word_highlight" && isActive) {
            wordColor = config.highlightColor;
          } else if (config.animation === "karaoke" && isPassed) {
            wordColor = config.highlightColor;
          }

          const wordStyle: CSSProperties = {
            color: wordColor,
            transition: "color 60ms linear",
            ...(config.animation === "karaoke" && isActive
              ? {
                  backgroundImage: `linear-gradient(to right, ${config.highlightColor} ${Math.max(
                    0,
                    Math.min(100, ((currentTime - w.start) / Math.max(0.01, w.end - w.start)) * 100)
                  )}%, ${config.textColor} ${Math.max(
                    0,
                    Math.min(100, ((currentTime - w.start) / Math.max(0.01, w.end - w.start)) * 100)
                  )}%)`,
                  backgroundClip: "text",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                }
              : {}),
          };

          return (
            <span
              key={idx}
              style={wordStyle}
            >
              {w.word}
              {idx < words.length - 1 ? " " : ""}
            </span>
          );
        })}
      </div>
    </div>
  );
}
