"use client";

import type { CaptionGroupData, WordTimestamp } from "@/lib/caption-engine/types";
import {
  Plus,
  Trash2,
  Scissors,
  Merge,
  RotateCcw,
  MessageSquareText,
} from "lucide-react";

interface TranscriptSidebarProps {
  groups: CaptionGroupData[];
  currentTime: number;
  selectedGroupIndex: number | null;
  onSeek: (time: number) => void;
  onSelectGroup: (index: number) => void;
  onUpdateGroups: (next: CaptionGroupData[]) => void;
  onResetToOriginal: () => Promise<void>;
}

function redistributeWords(
  text: string,
  start: number,
  end: number,
  existingWords: WordTimestamp[]
): WordTimestamp[] {
  const tokens = text
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (tokens.length === 0) return [];

  if (tokens.length === existingWords.length) {
    return tokens.map((w, i) => ({
      ...existingWords[i],
      word: w,
    }));
  }

  const totalDur = Math.max(0.1, end - start);
  const step = totalDur / tokens.length;
  return tokens.map((w, i) => ({
    word: w,
    start: Number((start + i * step).toFixed(3)),
    end: Number((start + (i + 1) * step).toFixed(3)),
    confidence: 1,
    speaker: existingWords[0]?.speaker ?? null,
  }));
}

export function TranscriptSidebar({
  groups,
  currentTime,
  selectedGroupIndex,
  onSeek,
  onSelectGroup,
  onUpdateGroups,
  onResetToOriginal,
}: TranscriptSidebarProps) {
  function handleTextChange(index: number, newText: string) {
    const next = groups.map((g, i) => {
      if (i !== index) return g;
      return {
        ...g,
        text: newText,
        words: redistributeWords(newText, g.start, g.end, g.words),
      };
    });
    onUpdateGroups(next);
  }

  function handleTimeChange(
    index: number,
    field: "start" | "end",
    value: number
  ) {
    if (!Number.isFinite(value) || value < 0) return;
    const next = groups.map((g, i) => {
      if (i !== index) return g;
      const updatedStart = field === "start" ? value : g.start;
      const updatedEnd =
        field === "end"
          ? Math.max(updatedStart + 0.05, value)
          : Math.max(updatedStart + 0.05, g.end);
      return {
        ...g,
        start: Number(updatedStart.toFixed(2)),
        end: Number(updatedEnd.toFixed(2)),
        words: redistributeWords(g.text, updatedStart, updatedEnd, g.words),
      };
    });
    onUpdateGroups(next);
  }

  function handleAddCaption(afterIndex: number) {
    const ref = groups[afterIndex];
    const start = ref ? Number((ref.end + 0.05).toFixed(2)) : Number(currentTime.toFixed(2));
    const end = Number((start + 1.5).toFixed(2));
    const newGroup: CaptionGroupData = {
      groupIndex: afterIndex + 1,
      text: "New caption",
      start,
      end,
      words: redistributeWords("New caption", start, end, []),
    };

    const next = [
      ...groups.slice(0, afterIndex + 1),
      newGroup,
      ...groups.slice(afterIndex + 1),
    ].map((g, idx) => ({ ...g, groupIndex: idx }));

    onUpdateGroups(next);
  }

  function handleDeleteCaption(index: number) {
    const next = groups
      .filter((_, i) => i !== index)
      .map((g, idx) => ({ ...g, groupIndex: idx }));
    onUpdateGroups(next);
  }

  function handleSplitCaption(index: number) {
    const g = groups[index];
    if (!g) return;
    const tokens = g.text.trim().split(/\s+/).filter(Boolean);
    if (tokens.length < 2) return;

    const midWord = Math.ceil(tokens.length / 2);
    const firstText = tokens.slice(0, midWord).join(" ");
    const secondText = tokens.slice(midWord).join(" ");
    const midTime = Number(((g.start + g.end) / 2).toFixed(2));

    const first: CaptionGroupData = {
      ...g,
      text: firstText,
      end: midTime,
      words: redistributeWords(firstText, g.start, midTime, []),
    };
    const second: CaptionGroupData = {
      ...g,
      id: undefined,
      text: secondText,
      start: midTime,
      words: redistributeWords(secondText, midTime, g.end, []),
    };

    const next = [
      ...groups.slice(0, index),
      first,
      second,
      ...groups.slice(index + 1),
    ].map((item, idx) => ({ ...item, groupIndex: idx }));
    onUpdateGroups(next);
  }

  function handleMergeWithNext(index: number) {
    if (index >= groups.length - 1) return;
    const a = groups[index];
    const b = groups[index + 1];
    const mergedText = `${a.text} ${b.text}`.trim();
    const merged: CaptionGroupData = {
      ...a,
      text: mergedText,
      end: Math.max(a.end, b.end),
      words: [...a.words, ...b.words],
    };

    const next = [
      ...groups.slice(0, index),
      merged,
      ...groups.slice(index + 2),
    ].map((item, idx) => ({ ...item, groupIndex: idx }));
    onUpdateGroups(next);
  }

  return (
    <aside className="w-full lg:w-88 shrink-0 border-t lg:border-t-0 lg:border-l border-zinc-200 bg-white flex flex-col h-full overflow-hidden">
      <div className="px-4 py-3 border-b border-zinc-200 flex items-center justify-between bg-zinc-50/70">
        <div className="flex items-center gap-2">
          <MessageSquareText className="h-4 w-4 text-zinc-600" />
          <h2 className="text-sm font-semibold text-zinc-900">
            Transcript ({groups.length})
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            title="Add caption at current time"
            onClick={() => handleAddCaption(groups.length - 1)}
            className="inline-flex min-h-9 items-center gap-1 rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </button>
          <button
            type="button"
            title="Reset to original AI transcript"
            onClick={onResetToOriginal}
            className="inline-flex min-h-9 min-w-9 items-center justify-center gap-1 rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {groups.length === 0 ? (
          <div className="py-12 text-center text-xs text-zinc-500">
            No caption groups yet. Click &ldquo;Add&rdquo; to create a caption manually.
          </div>
        ) : (
          groups.map((g, idx) => {
            const isPlaying = currentTime >= g.start && currentTime <= g.end;
            const isSelected = selectedGroupIndex === idx;

            return (
              <div
                key={g.id ?? `${idx}-${g.start}`}
                onClick={() => {
                  onSelectGroup(idx);
                  onSeek(g.start);
                }}
                className={`rounded-lg border p-3 transition-colors cursor-pointer ${
                  isPlaying
                    ? "border-indigo-600 bg-indigo-50/40"
                    : isSelected
                      ? "border-zinc-400 bg-zinc-50"
                      : "border-zinc-200 hover:border-zinc-300 bg-white"
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-mono text-zinc-500">
                    <input
                      type="number"
                      step="0.05"
                      min="0"
                      value={g.start}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) =>
                        handleTimeChange(idx, "start", Number(e.target.value))
                      }
                      className="h-9 w-16 rounded border border-zinc-200 bg-white px-1.5 text-base sm:h-auto sm:w-14 sm:py-0.5 sm:text-[11px] text-zinc-800"
                    />
                    <span>→</span>
                    <input
                      type="number"
                      step="0.05"
                      min="0"
                      value={g.end}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) =>
                        handleTimeChange(idx, "end", Number(e.target.value))
                      }
                      className="h-9 w-16 rounded border border-zinc-200 bg-white px-1.5 text-base sm:h-auto sm:w-14 sm:py-0.5 sm:text-[11px] text-zinc-800"
                    />
                    {g.speaker != null && (
                      <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-sans text-zinc-600">
                        S{g.speaker + 1}
                      </span>
                    )}
                  </div>

                  <div
                    className="flex items-center gap-0.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      title="Split caption"
                      onClick={() => handleSplitCaption(idx)}
                      className="inline-flex min-h-9 min-w-9 items-center justify-center rounded text-zinc-400 hover:text-zinc-800 hover:bg-zinc-100 cursor-pointer"
                    >
                      <Scissors className="h-3.5 w-3.5" />
                    </button>
                    {idx < groups.length - 1 && (
                      <button
                        type="button"
                        title="Merge with next"
                        onClick={() => handleMergeWithNext(idx)}
                        className="inline-flex min-h-9 min-w-9 items-center justify-center rounded text-zinc-400 hover:text-zinc-800 hover:bg-zinc-100 cursor-pointer"
                      >
                        <Merge className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      title="Delete caption"
                      onClick={() => handleDeleteCaption(idx)}
                      className="inline-flex min-h-9 min-w-9 items-center justify-center rounded text-zinc-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <textarea
                  rows={2}
                  value={g.text}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => handleTextChange(idx, e.target.value)}
                  className="w-full resize-none rounded-md border border-zinc-200 bg-white px-2.5 py-2 text-base sm:py-1.5 sm:text-sm text-zinc-900 focus:border-indigo-600 focus:outline-none"
                />
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
