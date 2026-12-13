"use client";

import { useState } from "react";
import {
  CAPTION_PRESETS,
  getPresetBySlug,
  type AnimationStyle,
  type CaptionStyleConfig,
  type GroupingStrategy,
} from "@/lib/caption-engine";
import {
  Sparkles,
  Type,
  Palette,
  Wand2,
  AlignCenter,
  RotateCcw,
  Lock,
  Loader2,
} from "lucide-react";

interface StyleSidebarProps {
  config: CaptionStyleConfig;
  userPlanTier: string;
  regrouping: boolean;
  onChangeConfig: (next: CaptionStyleConfig) => void;
  onRegroup: (grouping: CaptionStyleConfig["grouping"]) => Promise<void>;
}

type StyleTab = "presets" | "typography" | "colors" | "animation" | "layout";

const FONT_FAMILIES = [
  "Inter",
  "Poppins",
  "Montserrat",
  "Plus Jakarta Sans",
  "Space Grotesk",
  "JetBrains Mono",
  "Oswald",
  "Georgia",
  "Courier New",
];

const ANIMATIONS: Array<{ id: AnimationStyle; label: string; desc: string }> = [
  { id: "word_highlight", label: "Word Highlight", desc: "Active word lights up" },
  { id: "karaoke", label: "Karaoke", desc: "Progressive fill across phrase" },
  { id: "pop_in", label: "Pop-in", desc: "Punchy scale entrance" },
  { id: "bounce", label: "Bounce", desc: "Spring overshoot entrance" },
  { id: "fade_in", label: "Fade-in", desc: "Smooth opacity entrance" },
  { id: "fade_out", label: "Fade-out", desc: "Smooth exit fade" },
  { id: "scale_up", label: "Scale-up", desc: "Clean zoom-in" },
  { id: "typewriter", label: "Typewriter", desc: "Sequential word reveal" },
  { id: "slide_up", label: "Slide-up", desc: "Upward motion entrance" },
  { id: "slide_down", label: "Slide-down", desc: "Downward motion entrance" },
  { id: "none", label: "None", desc: "Static display" },
];

const GROUPING_STRATEGIES: Array<{ id: GroupingStrategy; label: string }> = [
  { id: "auto", label: "Intelligent Auto" },
  { id: "single_word", label: "Single Word (1)" },
  { id: "two_words", label: "Two Words (2)" },
  { id: "three_words", label: "Three Words (3)" },
  { id: "four_words", label: "Four Words (4)" },
  { id: "sentence", label: "Sentence-based" },
];

export function StyleSidebar({
  config,
  userPlanTier,
  regrouping,
  onChangeConfig,
  onRegroup,
}: StyleSidebarProps) {
  const [tab, setTab] = useState<StyleTab>("presets");
  const [category, setCategory] = useState<string>("All");

  const isFree = userPlanTier === "FREE";

  const update = (patch: Partial<CaptionStyleConfig>) => {
    onChangeConfig({ ...config, ...patch });
  };

  const categories = ["All", "Creator", "Minimal", "Bold", "Social", "Podcast", "Cinema"];
  const filteredPresets =
    category === "All"
      ? CAPTION_PRESETS
      : CAPTION_PRESETS.filter((p) => p.category === category);

  return (
    <aside className="w-full lg:w-80 shrink-0 border-b lg:border-b-0 lg:border-r border-zinc-200 bg-white flex flex-col h-full overflow-hidden">
      {/* Sub-navigation */}
      <div className="grid grid-cols-5 border-b border-zinc-200 bg-zinc-50/70">
        {(
          [
            { id: "presets", label: "Styles", icon: Sparkles },
            { id: "typography", label: "Text", icon: Type },
            { id: "colors", label: "Colors", icon: Palette },
            { id: "animation", label: "Motion", icon: Wand2 },
            { id: "layout", label: "Layout", icon: AlignCenter },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex flex-col items-center justify-center py-2.5 gap-1 text-[11px] font-medium border-b-2 transition-colors cursor-pointer ${
                active
                  ? "border-indigo-600 text-indigo-600 bg-white"
                  : "border-transparent text-zinc-500 hover:text-zinc-900"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Panel body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {tab === "presets" && (
          <>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                {CAPTION_PRESETS.length} Caption Presets
              </span>
              <button
                type="button"
                onClick={() => {
                  const preset = getPresetBySlug(config.presetId);
                  onChangeConfig(structuredClone(preset.config));
                }}
                className="inline-flex items-center gap-1 text-xs text-zinc-600 hover:text-zinc-900 cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                    category === cat
                      ? "bg-zinc-900 text-white"
                      : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {filteredPresets.map((preset) => {
                const active = config.presetId === preset.slug;
                const locked = isFree && preset.isPro;
                return (
                  <button
                    key={preset.slug}
                    type="button"
                    disabled={locked}
                    onClick={() => {
                      if (locked) return;
                      onChangeConfig(structuredClone(preset.config));
                    }}
                    className={`group relative rounded-lg border p-2.5 text-left transition-all ${locked ? "cursor-not-allowed opacity-75" : "cursor-pointer"} ${
                      active
                        ? "border-indigo-600 ring-1 ring-indigo-600 bg-indigo-50/30"
                        : "border-zinc-200 hover:border-zinc-300 bg-white"
                    }`}
                  >
                    <div className="h-12 rounded bg-zinc-900 flex items-center justify-center px-2 overflow-hidden">
                      <span
                        style={{
                          fontFamily: preset.config.fontFamily,
                          fontWeight: preset.config.fontWeight,
                          color: preset.config.textColor,
                          textTransform: preset.config.uppercase
                            ? "uppercase"
                            : "none",
                          fontStyle: preset.config.italic ? "italic" : "normal",
                        }}
                        className="text-xs truncate"
                      >
                        Sample{" "}
                        <span style={{ color: preset.config.highlightColor }}>
                          Word
                        </span>
                      </span>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-1">
                      <span className="text-xs font-medium text-zinc-900 truncate">
                        {preset.name}
                      </span>
                      {locked && (
                        <span
                        title="Creator Pro preset"
                          className="inline-flex items-center gap-0.5 rounded bg-amber-50 px-1 py-0.5 text-[10px] font-medium text-amber-700"
                        >
                          <Lock className="h-2.5 w-2.5" />
                          Pro
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {tab === "typography" && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Font Family
              </label>
              <select
                value={config.fontFamily}
                onChange={(e) => update({ fontFamily: e.target.value })}
                className="w-full rounded-lg border border-zinc-200 px-2.5 py-1.5 text-sm bg-white"
              >
                {FONT_FAMILIES.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-medium text-zinc-700">Font Size</span>
                <span className="text-zinc-500">{config.fontSize}px</span>
              </div>
              <input
                type="range"
                min={28}
                max={92}
                value={config.fontSize}
                onChange={(e) => update({ fontSize: Number(e.target.value) })}
                className="w-full accent-indigo-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Font Weight
              </label>
              <select
                value={config.fontWeight}
                onChange={(e) =>
                  update({
                    fontWeight: Number(e.target.value) as CaptionStyleConfig["fontWeight"],
                  })
                }
                className="w-full rounded-lg border border-zinc-200 px-2.5 py-1.5 text-sm bg-white"
              >
                {[400, 500, 600, 700, 800, 900].map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => update({ uppercase: !config.uppercase })}
                className={`flex-1 rounded-lg border py-1.5 text-xs font-medium cursor-pointer ${
                  config.uppercase
                    ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                    : "border-zinc-200 text-zinc-700"
                }`}
              >
                AA Uppercase
              </button>
              <button
                type="button"
                onClick={() => update({ italic: !config.italic })}
                className={`flex-1 rounded-lg border py-1.5 text-xs font-medium italic cursor-pointer ${
                  config.italic
                    ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                    : "border-zinc-200 text-zinc-700"
                }`}
              >
                I Italic
              </button>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-medium text-zinc-700">Letter Spacing</span>
                <span className="text-zinc-500">{config.letterSpacing}px</span>
              </div>
              <input
                type="range"
                min={-1}
                max={6}
                step={0.2}
                value={config.letterSpacing}
                onChange={(e) =>
                  update({ letterSpacing: Number(e.target.value) })
                }
                className="w-full accent-indigo-600"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-medium text-zinc-700">Line Height</span>
                <span className="text-zinc-500">{config.lineHeight}</span>
              </div>
              <input
                type="range"
                min={0.9}
                max={1.8}
                step={0.05}
                value={config.lineHeight}
                onChange={(e) => update({ lineHeight: Number(e.target.value) })}
                className="w-full accent-indigo-600"
              />
            </div>
          </div>
        )}

        {tab === "colors" && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Text Color
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={config.textColor}
                    onChange={(e) => update({ textColor: e.target.value })}
                    className="h-8 w-8 rounded border border-zinc-200 cursor-pointer"
                  />
                  <input
                    type="text"
                    value={config.textColor}
                    onChange={(e) => update({ textColor: e.target.value })}
                    className="w-full rounded border border-zinc-200 px-2 py-1 text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Highlight Color
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={config.highlightColor}
                    onChange={(e) => update({ highlightColor: e.target.value })}
                    className="h-8 w-8 rounded border border-zinc-200 cursor-pointer"
                  />
                  <input
                    type="text"
                    value={config.highlightColor}
                    onChange={(e) => update({ highlightColor: e.target.value })}
                    className="w-full rounded border border-zinc-200 px-2 py-1 text-xs font-mono"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Background Style
              </label>
              <select
                value={config.backgroundMode}
                onChange={(e) => {
                  const mode = e.target.value as CaptionStyleConfig["backgroundMode"];
                  update({
                    backgroundMode: mode,
                    backgroundOpacity:
                      mode === "none"
                        ? 0
                        : config.backgroundOpacity === 0
                          ? 0.8
                          : config.backgroundOpacity,
                  });
                }}
                className="w-full rounded-lg border border-zinc-200 px-2.5 py-1.5 text-sm bg-white"
              >
                <option value="none">No Background</option>
                <option value="solid">Solid Box</option>
                <option value="semi_transparent">Semi-transparent</option>
                <option value="rounded">Rounded Pill</option>
              </select>
            </div>

            {config.backgroundMode !== "none" && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">
                      BG Color
                    </label>
                    <input
                      type="color"
                      value={config.backgroundColor}
                      onChange={(e) =>
                        update({ backgroundColor: e.target.value })
                      }
                      className="h-8 w-full rounded border border-zinc-200 cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">
                      Opacity ({Math.round(config.backgroundOpacity * 100)}%)
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={config.backgroundOpacity}
                      onChange={(e) =>
                        update({ backgroundOpacity: Number(e.target.value) })
                      }
                      className="w-full accent-indigo-600 mt-2"
                    />
                  </div>
                </div>
              </>
            )}

            <div className="pt-2 border-t border-zinc-100 space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Advanced effects</p>
              <div className="grid grid-cols-2 gap-3">
                {([
                  ["Outline Color", "outlineColor"],
                  ["Shadow Color", "shadowColor"],
                  ["Glow Color", "glowColor"],
                ] as const).map(([label, key]) => (
                  <div key={key}>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">{label}</label>
                    <input
                      type="color"
                      value={config[key]}
                      onChange={(e) => update({ [key]: e.target.value })}
                      className="h-8 w-full rounded border border-zinc-200 cursor-pointer"
                    />
                  </div>
                ))}
              </div>

              {config.backgroundMode !== "none" && (
                <>
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-medium text-zinc-700">Corner Radius</span>
                      <span className="text-zinc-500">{config.backgroundRadius}px</span>
                    </div>
                    <input type="range" min={0} max={36} value={config.backgroundRadius} onChange={(e) => update({ backgroundRadius: Number(e.target.value) })} className="w-full accent-indigo-600" />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-medium text-zinc-700">Horizontal Padding</span>
                      <span className="text-zinc-500">{config.backgroundPaddingX}px</span>
                    </div>
                    <input type="range" min={0} max={48} value={config.backgroundPaddingX} onChange={(e) => update({ backgroundPaddingX: Number(e.target.value) })} className="w-full accent-indigo-600" />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-medium text-zinc-700">Vertical Padding</span>
                      <span className="text-zinc-500">{config.backgroundPaddingY}px</span>
                    </div>
                    <input type="range" min={0} max={32} value={config.backgroundPaddingY} onChange={(e) => update({ backgroundPaddingY: Number(e.target.value) })} className="w-full accent-indigo-600" />
                  </div>
                </>
              )}

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-medium text-zinc-700">Outline Width</span>
                  <span className="text-zinc-500">{config.outlineWidth}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={8}
                  step={0.5}
                  value={config.outlineWidth}
                  onChange={(e) =>
                    update({ outlineWidth: Number(e.target.value) })
                  }
                  className="w-full accent-indigo-600"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-medium text-zinc-700">Drop Shadow</span>
                  <span className="text-zinc-500">{config.shadowBlur}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={16}
                  value={config.shadowBlur}
                  onChange={(e) =>
                    update({ shadowBlur: Number(e.target.value) })
                  }
                  className="w-full accent-indigo-600"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-medium text-zinc-700">Glow Intensity</span>
                  <span className="text-zinc-500">{config.glowIntensity}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={20}
                  value={config.glowIntensity}
                  onChange={(e) =>
                    update({ glowIntensity: Number(e.target.value) })
                  }
                  className="w-full accent-indigo-600"
                />
              </div>
            </div>
          </div>
        )}

        {tab === "animation" && (
          <div className="space-y-2">
            {ANIMATIONS.map((anim) => {
              const active = config.animation === anim.id;
              return (
                <button
                  key={anim.id}
                  type="button"
                  onClick={() => update({ animation: anim.id })}
                  className={`w-full rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                    active
                      ? "border-indigo-600 bg-indigo-50/50 text-indigo-900"
                      : "border-zinc-200 hover:border-zinc-300 bg-white"
                  }`}
                >
                  <div className="text-xs font-semibold">{anim.label}</div>
                  <div className="text-[11px] text-zinc-500">{anim.desc}</div>
                </button>
              );
            })}
          </div>
        )}

        {tab === "layout" && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                Vertical Position
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {(["top", "center", "bottom", "custom"] as const).map((pos) => (
                  <button
                    key={pos}
                    type="button"
                    onClick={() => update({ position: pos })}
                    className={`rounded-lg border py-1.5 text-xs font-medium capitalize cursor-pointer ${
                      config.position === pos
                        ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                        : "border-zinc-200 text-zinc-700"
                    }`}
                  >
                    {pos}
                  </button>
                ))}
              </div>
            </div>

            {config.position === "custom" && (
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-medium text-zinc-700">Y Offset</span>
                  <span className="text-zinc-500">{config.customYPercent}%</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={90}
                  value={config.customYPercent}
                  onChange={(e) =>
                    update({ customYPercent: Number(e.target.value) })
                  }
                  className="w-full accent-indigo-600"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                Text Alignment
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(["left", "center", "right"] as const).map((align) => (
                  <button
                    key={align}
                    type="button"
                    onClick={() => update({ alignment: align })}
                    className={`rounded-lg border py-1.5 text-xs font-medium capitalize cursor-pointer ${
                      config.alignment === align
                        ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                        : "border-zinc-200 text-zinc-700"
                    }`}
                  >
                    {align}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-zinc-200 space-y-3">
              <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Caption Grouping
              </label>
              <select
                value={config.grouping.strategy}
                onChange={(e) =>
                  update({
                    grouping: {
                      ...config.grouping,
                      strategy: e.target.value as GroupingStrategy,
                    },
                  })
                }
                className="w-full rounded-lg border border-zinc-200 px-2.5 py-1.5 text-sm bg-white"
              >
                {GROUPING_STRATEGIES.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                disabled={regrouping}
                onClick={() => onRegroup(config.grouping)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-zinc-200 bg-zinc-900 px-3 py-2 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50 cursor-pointer"
              >
                {regrouping && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Apply Grouping to Transcript
              </button>
              <p className="text-[11px] text-zinc-500">
                Re-groups existing word timestamps without re-running transcription.
              </p>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
