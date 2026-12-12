import type { CaptionGroupData, CaptionStyleConfig } from "./types";

/**
 * Converts #RRGGBB hex + opacity (0..1) into ASS &HAABBGGRR format.
 * Note: ASS alpha 00 = fully opaque, FF = fully transparent.
 */
export function hexToAssColor(hex: string, opacity = 1): string {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "0").slice(0, 6);

  const r = full.slice(0, 2).toUpperCase();
  const g = full.slice(2, 4).toUpperCase();
  const b = full.slice(4, 6).toUpperCase();

  const clampedOpacity = Math.max(0, Math.min(1, opacity));
  const alphaByte = Math.round((1 - clampedOpacity) * 255)
    .toString(16)
    .padStart(2, "0")
    .toUpperCase();

  return `&H${alphaByte}${b}${g}${r}`;
}

/**
 * Converts #RRGGBB hex to ASS inline color &HBBGGRR& (no alpha).
 */
export function hexToAssInlineColor(hex: string): string {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean.padEnd(6, "0").slice(0, 6);

  const r = full.slice(0, 2).toUpperCase();
  const g = full.slice(2, 4).toUpperCase();
  const b = full.slice(4, 6).toUpperCase();
  return `&H${b}${g}${r}&`;
}

export function formatAssTime(seconds: number): string {
  const safe = Math.max(0, seconds);
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const centis = Math.floor((safe - Math.floor(safe)) * 100);

  return `${hours}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(
    2,
    "0"
  )}.${String(centis).padStart(2, "0")}`;
}

function escapeAssText(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/\{/g, "\\{")
    .replace(/\}/g, "\\}")
    .replace(/\r?\n/g, "\\N");
}

function getAssAlignment(config: CaptionStyleConfig): number {
  const col =
    config.alignment === "left" ? 1 : config.alignment === "right" ? 3 : 2;
  if (config.position === "top") return col + 6; // 7, 8, 9
  if (config.position === "center") return col + 3; // 4, 5, 6
  return col; // 1, 2, 3 (bottom)
}

function getTargetY(config: CaptionStyleConfig, playResY: number): number {
  if (config.position === "top") {
    return Math.round(playResY * 0.14);
  }
  if (config.position === "center") {
    return Math.round(playResY * 0.5);
  }
  if (config.position === "custom") {
    const pct = Math.max(8, Math.min(92, config.customYPercent));
    return Math.round((playResY * pct) / 100);
  }
  return Math.round(playResY * 0.85);
}

function getTargetX(config: CaptionStyleConfig, playResX: number): number {
  const margin = Math.round(
    (playResX * (config.grouping?.safeAreaMarginPercent ?? 8)) / 100
  );
  if (config.alignment === "left") return margin;
  if (config.alignment === "right") return playResX - margin;
  return Math.round(playResX / 2);
}

function buildAnimatedDialogueText(
  group: CaptionGroupData,
  config: CaptionStyleConfig,
  x: number,
  y: number
): string {
  const formatWord = (w: string) =>
    escapeAssText(config.uppercase ? w.toUpperCase() : w);

  const primaryInline = hexToAssInlineColor(config.textColor);
  const highlightInline = hexToAssInlineColor(config.highlightColor);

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

  const posTag =
    config.position === "custom" ? `\\pos(${x},${y})` : "";

  switch (config.animation) {
    case "pop_in": {
      const body = words.map((w) => formatWord(w.word)).join(" ");
      return `{${posTag}\\fscx65\\fscy65\\t(0,110,\\fscx108\\fscy108)\\t(110,180,\\fscx100\\fscy100)}${body}`;
    }

    case "bounce": {
      const body = words.map((w) => formatWord(w.word)).join(" ");
      return `{${posTag}\\fscx70\\fscy70\\t(0,90,\\fscx115\\fscy115)\\t(90,160,\\fscx95\\fscy95)\\t(160,220,\\fscx100\\fscy100)}${body}`;
    }

    case "fade_in": {
      const body = words.map((w) => formatWord(w.word)).join(" ");
      return `{${posTag}\\fad(180,0)}${body}`;
    }

    case "fade_out": {
      const body = words.map((w) => formatWord(w.word)).join(" ");
      return `{${posTag}\\fad(0,200)}${body}`;
    }

    case "scale_up": {
      const body = words.map((w) => formatWord(w.word)).join(" ");
      return `{${posTag}\\fscx75\\fscy75\\t(0,180,\\fscx100\\fscy100)}${body}`;
    }

    case "slide_up": {
      const body = words.map((w) => formatWord(w.word)).join(" ");
      return `{\\move(${x},${y + 38},${x},${y},0,180)\\fad(140,0)}${body}`;
    }

    case "slide_down": {
      const body = words.map((w) => formatWord(w.word)).join(" ");
      return `{\\move(${x},${y - 38},${x},${y},0,180)\\fad(140,0)}${body}`;
    }

    case "karaoke": {
      const parts = words.map((w) => {
        const durCs = Math.max(5, Math.round((w.end - w.start) * 100));
        return `{\\kf${durCs}}${formatWord(w.word)}`;
      });
      return `${posTag ? `{${posTag}}` : ""}${parts.join(" ")}`;
    }

    case "word_highlight": {
      const parts = words.map((w) => {
        const startMs = Math.max(0, Math.round((w.start - group.start) * 1000));
        const endMs = Math.max(
          startMs + 40,
          Math.round((w.end - group.start) * 1000)
        );
        return `{\\c${primaryInline}\\t(${startMs},${startMs + 1},\\c${highlightInline})\\t(${endMs},${endMs + 1},\\c${primaryInline})}${formatWord(
          w.word
        )}`;
      });
      return `${posTag ? `{${posTag}}` : ""}${parts.join(" ")}`;
    }

    case "typewriter": {
      const parts = words.map((w, idx) => {
        if (idx === 0) return formatWord(w.word);
        const startMs = Math.max(10, Math.round((w.start - group.start) * 1000));
        return `{\\alpha&HFF&\\t(${startMs},${startMs + 1},\\alpha&H00&)}${formatWord(
          w.word
        )}`;
      });
      return `${posTag ? `{${posTag}}` : ""}${parts.join(" ")}`;
    }

    case "none":
    default: {
      const body = words.map((w) => formatWord(w.word)).join(" ");
      return `${posTag ? `{${posTag}}` : ""}${body}`;
    }
  }
}

export interface AssGenerationOptions {
  playResX: number;
  playResY: number;
  includeWatermark?: boolean;
  watermarkText?: string;
}

export function generateAssSubtitle(
  groups: CaptionGroupData[],
  config: CaptionStyleConfig,
  options: AssGenerationOptions
): string {
  const playResX = Math.max(320, Math.round(options.playResX));
  const playResY = Math.max(320, Math.round(options.playResY));
  const scaleFactor = Math.min(playResX, playResY) / 1080;

  const fontSize = Math.max(18, Math.round(config.fontSize * scaleFactor));
  const outline = Math.max(
    0,
    Number((config.outlineWidth * scaleFactor).toFixed(2))
  );
  const glow = Math.max(0, Number((config.glowIntensity * scaleFactor).toFixed(2)));
  const shadow = Math.max(
    0,
    Number(
      ((config.shadowBlur > 0 || config.shadowOffsetY > 0 || glow > 0
        ? Math.max(1, config.shadowOffsetY, glow)
        : 0) * scaleFactor).toFixed(2)
    )
  );
  const hasBox = config.backgroundMode !== "none" && config.backgroundOpacity > 0;
  const borderStyle = hasBox ? 3 : 1;

  // In ASS, SecondaryColour is used as the initial un-filled karaoke color,
  // and PrimaryColour is the highlighted karaoke fill color.
  const isKaraoke = config.animation === "karaoke";
  const primaryColor = isKaraoke
    ? hexToAssColor(config.highlightColor, 1)
    : hexToAssColor(config.textColor, 1);
  const secondaryColor = isKaraoke
    ? hexToAssColor(config.textColor, 1)
    : hexToAssColor(config.highlightColor, 1);

  const outlineColor = hasBox
    ? hexToAssColor(config.backgroundColor, config.backgroundOpacity)
    : hexToAssColor(config.outlineColor, 1);
  const backColor = hexToAssColor(
    config.backgroundMode !== "none"
      ? config.backgroundColor
      : glow > 0
        ? config.glowColor
        : config.shadowColor,
    config.backgroundMode !== "none" ? config.backgroundOpacity : 0.75
  );

  const boldFlag = config.fontWeight >= 600 ? -1 : 0;
  const italicFlag = config.italic ? -1 : 0;
  const alignment = getAssAlignment(config);
  const marginH = Math.round(
    (playResX * (config.grouping?.safeAreaMarginPercent ?? 8)) / 100
  );
  const marginV = Math.round(playResY * 0.08);
  const boxOutline = hasBox
    ? Math.max(
        4,
        Math.round(Math.max(config.backgroundPaddingX, config.backgroundPaddingY) * scaleFactor)
      )
    : outline;

  const header = [
    "[Script Info]",
    "Title: CapGen AI Captions",
    "ScriptType: v4.00+",
    `PlayResX: ${playResX}`,
    `PlayResY: ${playResY}`,
    "WrapStyle: 0",
    "ScaledBorderAndShadow: yes",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    `Style: Default,${config.fontFamily},${fontSize},${primaryColor},${secondaryColor},${outlineColor},${backColor},${boldFlag},${italicFlag},0,0,100,100,${config.letterSpacing},0,${borderStyle},${boxOutline},${shadow},${alignment},${marginH},${marginH},${marginV},1`,
    `Style: Watermark,Inter,${Math.max(14, Math.round(24 * scaleFactor))},&H66FFFFFF,&H66FFFFFF,&H88000000,&H00000000,0,0,0,0,100,100,0,0,1,1.5,1,9,24,24,20,1`,
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
  ];

  const targetX = getTargetX(config, playResX);
  const targetY = getTargetY(config, playResY);

  const events = groups.map((group) => {
    const start = formatAssTime(group.start);
    const end = formatAssTime(group.end);
    const text = buildAnimatedDialogueText(group, config, targetX, targetY);
    return `Dialogue: 0,${start},${end},Default,,0,0,0,,${text}`;
  });

  if (options.includeWatermark && groups.length > 0) {
    const maxEnd = Math.max(...groups.map((g) => g.end));
    const label = escapeAssText(options.watermarkText ?? "CapGen.ai");
    events.push(
      `Dialogue: 1,0:00:00.00,${formatAssTime(maxEnd)},Watermark,,0,0,0,,${label}`
    );
  }

  return [...header, ...events, ""].join("\n");
}
