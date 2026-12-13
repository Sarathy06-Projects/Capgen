"use client";

import { useState, useRef, type MouseEvent } from "react";
import type { CaptionGroupData } from "@/lib/caption-engine/types";
import { ZoomIn, ZoomOut } from "lucide-react";

interface TimelineProps {
  duration: number;
  currentTime: number;
  groups: CaptionGroupData[];
  selectedGroupIndex: number | null;
  onSeek: (time: number) => void;
  onSelectGroup: (index: number) => void;
}

export function Timeline({
  duration,
  currentTime,
  groups,
  selectedGroupIndex,
  onSeek,
  onSelectGroup,
}: TimelineProps) {
  const [zoom, setZoom] = useState(1);
  const trackRef = useRef<HTMLDivElement>(null);

  const safeDuration = Math.max(duration || 10, 1);
  const playheadPercent = Math.min(100, Math.max(0, (currentTime / safeDuration) * 100));

  function handleTrackClick(e: MouseEvent<HTMLDivElement>) {
    if (!trackRef.current) return;
    const rect = trackRef.current.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    onSeek(Number((ratio * safeDuration).toFixed(2)));
  }

  const tickCount = Math.min(20, Math.max(4, Math.ceil(safeDuration / 5) * zoom));
  const ticks = Array.from({ length: tickCount + 1 }, (_, i) =>
    Number(((safeDuration * i) / tickCount).toFixed(1))
  );

  return (
    <div className="border-t border-zinc-200 bg-white px-2 sm:px-4 py-2 sm:py-2.5 select-none">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2 sm:gap-3 text-[10px] sm:text-xs text-zinc-500">
          <span className="font-medium text-zinc-700">Timeline</span>
          <span className="font-mono whitespace-nowrap">
            {currentTime.toFixed(2)}s / {safeDuration.toFixed(2)}s
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(1, z - 0.5))}
            className="inline-flex min-h-9 min-w-9 sm:min-h-8 sm:min-w-8 items-center justify-center rounded border border-zinc-200 text-zinc-600 hover:bg-zinc-100 cursor-pointer"
            title="Zoom out"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <span className="text-xs font-mono text-zinc-600 w-9 text-center">
            {zoom}x
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(4, z + 0.5))}
            className="inline-flex min-h-9 min-w-9 sm:min-h-8 sm:min-w-8 items-center justify-center rounded border border-zinc-200 text-zinc-600 hover:bg-zinc-100 cursor-pointer"
            title="Zoom in"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="overflow-x-auto pb-1">
        <div
          ref={trackRef}
          onClick={handleTrackClick}
          style={{ width: `${zoom * 100}%` }}
          className="relative min-w-full cursor-pointer"
        >
          {/* Time ruler */}
          <div className="flex justify-between text-[10px] font-mono text-zinc-400 border-b border-zinc-200 pb-1 mb-1.5">
            {ticks.map((t, i) => (
              <span key={i}>{t}s</span>
            ))}
          </div>

          {/* Caption blocks track */}
          <div className="relative h-10 rounded-lg bg-zinc-100 border border-zinc-200 overflow-hidden">
            {groups.map((g, idx) => {
              const leftPct = (g.start / safeDuration) * 100;
              const widthPct = Math.max(
                0.8,
                ((g.end - g.start) / safeDuration) * 100
              );
              const isSelected = selectedGroupIndex === idx;
              const isCurrent = currentTime >= g.start && currentTime <= g.end;

              return (
                <button
                  key={g.id ?? `${idx}-${g.start}`}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectGroup(idx);
                    onSeek(g.start);
                  }}
                  style={{
                    left: `${leftPct}%`,
                    width: `${widthPct}%`,
                  }}
                  title={g.text}
                  className={`absolute top-1.5 bottom-1.5 rounded px-1.5 text-[10px] font-medium truncate text-left transition-colors cursor-pointer ${
                    isCurrent
                      ? "bg-indigo-600 text-white"
                      : isSelected
                        ? "bg-indigo-200 text-indigo-900 border border-indigo-400"
                        : "bg-white text-zinc-700 border border-zinc-300 hover:border-indigo-400"
                  }`}
                >
                  {g.text}
                </button>
              );
            })}

            {/* Playhead */}
            <div
              style={{ left: `${playheadPercent}%` }}
              className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-red-500 z-10"
            >
              <div className="w-2.5 h-2.5 -ml-[4px] -mt-0.5 rounded-full bg-red-500" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
