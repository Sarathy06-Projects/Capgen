import { describe, it, expect } from "vitest";
import {
  CAPTION_PRESETS,
  groupWordsIntoCaptions,
  generateAssSubtitle,
  generateSrtSubtitle,
  generateVttSubtitle,
  hexToAssColor,
  type WordTimestamp,
  type AnimationStyle,
} from "../src/lib/caption-engine";

const SAMPLE_WORDS: WordTimestamp[] = [
  { word: "Hello", start: 0.1, end: 0.45, confidence: 0.99, speaker: 0 },
  { word: "creators,", start: 0.48, end: 0.92, confidence: 0.98, speaker: 0 },
  { word: "welcome", start: 1.5, end: 1.85, confidence: 0.97, speaker: 0 },
  { word: "to", start: 1.88, end: 2.0, confidence: 0.99, speaker: 0 },
  { word: "CapGen!", start: 2.02, end: 2.55, confidence: 0.96, speaker: 0 },
  { word: "How", start: 2.7, end: 2.9, confidence: 0.99, speaker: 1 },
  { word: "are", start: 2.92, end: 3.1, confidence: 0.98, speaker: 1 },
  { word: "you?", start: 3.12, end: 3.5, confidence: 0.99, speaker: 1 },
];

describe("Caption Preset Library", () => {
  it("provides at least 20 distinct working presets", () => {
    expect(CAPTION_PRESETS.length).toBeGreaterThanOrEqual(20);
    const slugs = new Set(CAPTION_PRESETS.map((p) => p.slug));
    expect(slugs.size).toBe(CAPTION_PRESETS.length);
    const configs = new Set(CAPTION_PRESETS.map((p) => JSON.stringify(p.config)));
    expect(configs.size).toBe(CAPTION_PRESETS.length);

    for (const preset of CAPTION_PRESETS) {
      expect(preset.config.presetId).toBe(preset.slug);
      expect(preset.name.trim()).not.toBe("");
      expect(preset.description.trim()).not.toBe("");
      expect(preset.config.fontSize).toBeGreaterThan(0);
      expect(preset.config.grouping.maxWords).toBeGreaterThan(0);
      expect(preset.config.grouping.maxCharsPerLine).toBeGreaterThan(0);
    }
  });
});

describe("Caption Grouping Engine", () => {
  it("groups single_word captions without overlaps", () => {
    const groups = groupWordsIntoCaptions(SAMPLE_WORDS, {
      config: {
        strategy: "single_word",
        maxWords: 1,
        maxCharsPerLine: 24,
        maxDurationSeconds: 2.5,
        pauseThresholdSeconds: 0.45,
        safeAreaMarginPercent: 8,
      },
      aspectRatio: "9:16",
      videoDuration: 4.0,
    });

    expect(groups).toHaveLength(SAMPLE_WORDS.length);
    for (let i = 0; i < groups.length - 1; i++) {
      expect(groups[i].end).toBeLessThanOrEqual(groups[i + 1].start);
    }
  });

  it("splits on speaker change and speaking pauses in auto mode", () => {
    const groups = groupWordsIntoCaptions(SAMPLE_WORDS, {
      config: {
        strategy: "auto",
        maxWords: 4,
        maxCharsPerLine: 28,
        maxDurationSeconds: 2.8,
        pauseThresholdSeconds: 0.45,
        safeAreaMarginPercent: 8,
      },
      aspectRatio: "16:9",
      videoDuration: 3.4,
    });

    expect(groups.length).toBeGreaterThanOrEqual(3);
    expect(groups[0].text).toBe("Hello creators,");
    expect(groups[groups.length - 1].end).toBeLessThanOrEqual(3.4);
  });
});

describe("ASS, SRT, and VTT Subtitle Generation", () => {
  it("converts hex and opacity to ASS &HAABBGGRR format", () => {
    expect(hexToAssColor("#FF0000", 1)).toBe("&H000000FF");
    expect(hexToAssColor("#00FF00", 0)).toBe("&HFF00FF00");
  });

  it("generates valid ASS output for all 11 animation styles", () => {
    const animations: AnimationStyle[] = [
      "none",
      "pop_in",
      "bounce",
      "fade_in",
      "fade_out",
      "scale_up",
      "word_highlight",
      "karaoke",
      "typewriter",
      "slide_up",
      "slide_down",
    ];

    const groups = groupWordsIntoCaptions(SAMPLE_WORDS, {
      config: CAPTION_PRESETS[0].config.grouping,
      aspectRatio: "9:16",
      videoDuration: 4.0,
    });

    for (const animation of animations) {
      const ass = generateAssSubtitle(
        groups,
        { ...CAPTION_PRESETS[0].config, animation },
        { playResX: 1080, playResY: 1920, includeWatermark: true }
      );
      expect(ass).toContain("[Script Info]");
      expect(ass).toContain("PlayResX: 1080");
      expect(ass).toContain("PlayResY: 1920");
      expect(ass).toContain("Dialogue: 0,");
      expect(ass).toContain("CapGen.ai");
    }
  });

  it("renders a dialogue event for every preset and maps preset styling into ASS", () => {
    const groups = groupWordsIntoCaptions(SAMPLE_WORDS, {
      config: CAPTION_PRESETS[0].config.grouping,
      aspectRatio: "9:16",
      videoDuration: 4,
    });

    for (const preset of CAPTION_PRESETS) {
      const ass = generateAssSubtitle(groups, preset.config, {
        playResX: 1080,
        playResY: 1920,
      });
      expect(ass).toContain(`Style: Default,${preset.config.fontFamily},`);
      expect(ass).toContain("Dialogue: 0,");
      if (preset.config.animation === "karaoke") {
        expect(ass).toContain("\\kf");
      }
      if (preset.config.animation === "word_highlight") {
        expect(ass).toContain("\\t(");
      }
    }
  });

  it("generates valid SRT and VTT preserving punctuation and timing", () => {
    const groups = groupWordsIntoCaptions(SAMPLE_WORDS, {
      config: CAPTION_PRESETS[0].config.grouping,
      aspectRatio: "16:9",
      videoDuration: 4.0,
    });
    const srt = generateSrtSubtitle(groups);
    const vtt = generateVttSubtitle(groups);

    expect(srt).toContain("00:00:00,100 -->");
    expect(srt).toContain("Hello creators,");
    expect(vtt.startsWith("WEBVTT")).toBe(true);
    expect(vtt).toContain("00:00:00.100 -->");
  });
});
