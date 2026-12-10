import type {
  CaptionGroupData,
  GroupingConfig,
  WordTimestamp,
} from "./types";

const TERMINAL_PUNCTUATION = /[.!?。？！]$/;
const CLAUSE_PUNCTUATION = /[,;:—–]$/;

export interface GroupingOptions {
  config: GroupingConfig;
  aspectRatio?: string | null;
  videoDuration?: number | null;
}

/**
 * Resolves effective word/character limits based on strategy and aspect ratio.
 */
function resolveLimits(
  config: GroupingConfig,
  aspectRatio?: string | null
): { maxWords: number; maxChars: number } {
  const isPortrait = aspectRatio === "9:16" || aspectRatio === "4:5";
  const baseChars = isPortrait
    ? Math.min(config.maxCharsPerLine, 22)
    : config.maxCharsPerLine;

  switch (config.strategy) {
    case "single_word":
      return { maxWords: 1, maxChars: baseChars };
    case "two_words":
      return { maxWords: 2, maxChars: baseChars };
    case "three_words":
      return { maxWords: 3, maxChars: baseChars };
    case "four_words":
      return { maxWords: 4, maxChars: baseChars };
    case "sentence":
      return {
        maxWords: Math.max(config.maxWords, 10),
        maxChars: Math.max(baseChars, isPortrait ? 30 : 48),
      };
    case "auto":
    default:
      return {
        maxWords: isPortrait ? Math.min(config.maxWords, 3) : config.maxWords,
        maxChars: baseChars,
      };
  }
}

/**
 * Converts word-level timestamps into synchronized, non-overlapping caption groups.
 */
export function groupWordsIntoCaptions(
  words: WordTimestamp[],
  options: GroupingOptions
): CaptionGroupData[] {
  if (!words.length) return [];

  const { config, aspectRatio, videoDuration } = options;
  const { maxWords, maxChars } = resolveLimits(config, aspectRatio);
  const pauseThreshold = Math.max(0.15, config.pauseThresholdSeconds);
  const maxDuration = Math.max(0.8, config.maxDurationSeconds);

  const sanitized: WordTimestamp[] = words
    .filter((w) => w.word.trim().length > 0)
    .map((w) => {
      const start = Math.max(0, w.start);
      const end = Math.max(start + 0.04, w.end);
      return {
        ...w,
        word: w.word.trim(),
        start: Number(start.toFixed(3)),
        end: Number(end.toFixed(3)),
      };
    })
    .sort((a, b) => a.start - b.start);

  if (!sanitized.length) return [];

  const groups: CaptionGroupData[] = [];
  let bucket: WordTimestamp[] = [];

  const flushBucket = () => {
    if (!bucket.length) return;
    const rawStart = bucket[0].start;
    const rawEnd = bucket[bucket.length - 1].end;
    const clampedEnd =
      videoDuration && videoDuration > 0
        ? Math.min(rawEnd, videoDuration)
        : rawEnd;

    const text = bucket.map((w) => w.word).join(" ");
    const speaker = bucket.find((w) => w.speaker != null)?.speaker ?? null;

    groups.push({
      groupIndex: groups.length,
      text,
      start: rawStart,
      end: Math.max(rawStart + 0.08, clampedEnd),
      speaker,
      words: bucket.map((w) => ({ ...w })),
    });
    bucket = [];
  };

  for (let i = 0; i < sanitized.length; i++) {
    const word = sanitized[i];
    if (bucket.length === 0) {
      bucket.push(word);
      continue;
    }

    const prev = bucket[bucket.length - 1];
    const gap = word.start - prev.end;
    const speakerChanged =
      word.speaker != null &&
      prev.speaker != null &&
      word.speaker !== prev.speaker;

    const nextTextLength =
      bucket.reduce((acc, w) => acc + w.word.length + 1, 0) + word.word.length;
    const nextDuration = word.end - bucket[0].start;

    const prevEndedSentence = TERMINAL_PUNCTUATION.test(prev.word);
    const prevEndedClause =
      CLAUSE_PUNCTUATION.test(prev.word) && bucket.length >= 2;

    const shouldBreak =
      bucket.length >= maxWords ||
      gap >= pauseThreshold ||
      speakerChanged ||
      nextTextLength > maxChars ||
      nextDuration > maxDuration ||
      prevEndedSentence ||
      (config.strategy === "auto" && prevEndedClause);

    if (shouldBreak) {
      flushBucket();
    }

    bucket.push(word);
  }

  flushBucket();

  // Enforce strict non-overlapping invariant across adjacent groups
  for (let i = 0; i < groups.length - 1; i++) {
    const current = groups[i];
    const next = groups[i + 1];
    if (current.end > next.start) {
      const midpoint = Number(((current.end + next.start) / 2).toFixed(3));
      const safeEnd = Math.max(current.start + 0.05, Math.min(next.start - 0.01, midpoint));
      current.end = safeEnd;
      if (current.words.length > 0) {
        const lastWord = current.words[current.words.length - 1];
        lastWord.end = Math.min(lastWord.end, safeEnd);
      }
    }
  }

  if (videoDuration && videoDuration > 0) {
    for (const g of groups) {
      g.start = Math.min(g.start, Math.max(0, videoDuration - 0.05));
      g.end = Math.min(g.end, videoDuration);
      if (g.end <= g.start) {
        g.end = Math.min(videoDuration, g.start + 0.05);
      }
    }
  }

  return groups;
}
