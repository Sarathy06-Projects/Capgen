export interface WordTimestamp {
  word: string;
  start: number;
  end: number;
  confidence: number;
  speaker?: number | null;
}

export interface CaptionGroupData {
  id?: string;
  groupIndex: number;
  text: string;
  start: number;
  end: number;
  speaker?: number | null;
  words: WordTimestamp[];
}

export type GroupingStrategy =
  | "single_word"
  | "two_words"
  | "three_words"
  | "four_words"
  | "sentence"
  | "auto";

export type AnimationStyle =
  | "none"
  | "pop_in"
  | "bounce"
  | "fade_in"
  | "fade_out"
  | "scale_up"
  | "word_highlight"
  | "karaoke"
  | "typewriter"
  | "slide_up"
  | "slide_down";

export type BackgroundMode = "none" | "solid" | "semi_transparent" | "rounded";
export type CaptionPosition = "top" | "center" | "bottom" | "custom";
export type CaptionAlignment = "left" | "center" | "right";
export type FontWeightValue = 400 | 500 | 600 | 700 | 800 | 900;

export interface GroupingConfig {
  strategy: GroupingStrategy;
  maxWords: number;
  maxCharsPerLine: number;
  maxDurationSeconds: number;
  pauseThresholdSeconds: number;
  safeAreaMarginPercent: number;
}

export interface CaptionStyleConfig {
  presetId: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: FontWeightValue;
  italic: boolean;
  uppercase: boolean;
  letterSpacing: number;
  lineHeight: number;
  textColor: string;
  highlightColor: string;
  backgroundColor: string;
  backgroundOpacity: number;
  backgroundMode: BackgroundMode;
  backgroundRadius: number;
  backgroundPaddingX: number;
  backgroundPaddingY: number;
  outlineWidth: number;
  outlineColor: string;
  shadowBlur: number;
  shadowOffsetY: number;
  shadowColor: string;
  glowIntensity: number;
  glowColor: string;
  position: CaptionPosition;
  customYPercent: number;
  alignment: CaptionAlignment;
  animation: AnimationStyle;
  grouping: GroupingConfig;
}

export interface CaptionPresetDefinition {
  slug: string;
  name: string;
  category: "Creator" | "Minimal" | "Bold" | "Podcast" | "Social" | "Cinema";
  description: string;
  isPro: boolean;
  config: CaptionStyleConfig;
}
