import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import {
  ArrowDownToLine,
  ArrowRight,
  AudioLines,
  Check,
  FileVideo2,
  Languages,
  MessageSquareText,
  Mic2,
  MousePointer2,
  Palette,
  Play,
  Scissors,
  ShieldCheck,
  Sparkles,
  Subtitles,
  WandSparkles,
  Zap,
} from "lucide-react";
import { PLAN_CATALOG } from "@/lib/plans";
import { CAPTION_PRESETS } from "@/lib/caption-engine";
import { HomeHeroActions } from "@/components/home-cta";
import { MarketingShell } from "@/components/seo/marketing-shell";
import { buildSeoMetadata, SITE_URL } from "@/lib/seo";
import {
  JsonLd,
  buildOrganizationSchema,
  buildWebsiteSchema,
  buildSoftwareApplicationSchema,
} from "@/components/seo/json-ld";

export const metadata: Metadata = buildSeoMetadata({
  title: "AI Caption Generator for Video | CapGen",
  description:
    "Create editable AI captions for MP4, MOV, and WebM videos. Style word-level captions, edit timing, and export captioned MP4, SRT, VTT, or ASS files with CapGen.",
  path: "/",
});

const workflows = [
  {
    number: "01",
    icon: FileVideo2,
    title: "Upload your video",
    description:
      "Start with an MP4, MOV, or WebM file. Choose a language or let speech recognition detect it.",
  },
  {
    number: "02",
    icon: MessageSquareText,
    title: "Review and style captions",
    description:
      "Edit the transcript and timing, group words into readable phrases, then choose a caption style.",
  },
  {
    number: "03",
    icon: ArrowDownToLine,
    title: "Export for your workflow",
    description:
      "Render captions into an MP4 or download SRT, VTT, or ASS subtitles for your editing tools.",
  },
];

const faqs = [
  {
    question: "What video formats can I upload?",
    answer:
      "CapGen accepts MP4, MOV, and WebM video files. Upload limits depend on your plan.",
  },
  {
    question: "Can I edit captions after transcription?",
    answer:
      "Yes. Review and edit transcript words and caption timing in the studio, change how words are grouped, and preview styles before exporting.",
  },
  {
    question: "Which caption and subtitle exports are available?",
    answer:
      "Export a captioned MP4, or download subtitle files in SRT, VTT, and ASS formats. MP4 rendering is available in the browser or through the processing worker when configured.",
  },
  {
    question: "Does AI transcription need review?",
    answer:
      "Speech recognition can make mistakes with names, accents, background noise, and overlapping voices. CapGen keeps the transcript editable so you can review it before export.",
  },
  {
    question: "What is included in the free plan?",
    answer:
      "The Starter plan includes 1 transcription minute and 5 video exports per month, up to 720p MP4 export, and 6 starter caption styles. See the plan cards for current limits.",
  },
  {
    question: "Can I use captions for vertical and horizontal video?",
    answer:
      "Yes. The editor and renderer preserve the source aspect ratio, so you can work with vertical short-form video and horizontal video.",
  },
];

const seoLinks = [
  {
    href: "/free-caption-generator",
    title: "Free Caption Generator",
    description: "Explore the Starter plan and create captions for a short clip.",
  },
  {
    href: "/ai-subtitle-generator",
    title: "AI Subtitle Generator",
    description: "Turn spoken audio into editable, timed subtitle cues.",
  },
  {
    href: "/video-caption-generator",
    title: "Video Caption Generator",
    description: "Style burned-in captions for vertical and horizontal videos.",
  },
  {
    href: "/video-to-text",
    title: "Video to Text",
    description: "Create a searchable transcript from spoken video content.",
  },
  {
    href: "/srt-subtitle-generator",
    title: "SRT Subtitle Generator",
    description: "Export SubRip subtitles for common video workflows.",
  },
  {
    href: "/blog",
    title: "Captioning Guides",
    description: "Read practical guidance on captions, subtitles, and exports.",
  },
];

export default function HomePage() {
  return (
    <MarketingShell>
      <JsonLd
        data={[
          buildOrganizationSchema(SITE_URL),
          buildWebsiteSchema(SITE_URL),
          buildSoftwareApplicationSchema({
            name: "CapGen AI Caption Generator",
            description:
              "Create and edit word-timed captions for video, then export MP4, SRT, VTT, or ASS files.",
            url: SITE_URL,
          }),
        ]}
      />

      <section className="relative isolate overflow-hidden bg-[linear-gradient(135deg,#ffffff_0%,#ffffff_48%,#eef2ff_100%)] text-zinc-900">
        <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_78%_28%,rgba(129,140,248,0.18),transparent_40%),radial-gradient(ellipse_at_8%_86%,rgba(56,189,248,0.10),transparent_34%)]" />
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[0.94fr_1.06fr] lg:gap-10 lg:py-24">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-white/80 px-3 py-1.5 text-xs font-medium text-indigo-800 shadow-sm shadow-indigo-950/[0.03]">
              <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
              AI video caption generator and subtitle editor
            </span>
            <h1 className="mt-6 max-w-2xl text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl lg:text-[3.55rem]">
              Make every word in your video easier to follow.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-zinc-600 sm:text-lg">
              Generate word-timed captions, refine them in a video editor, and
              export a captioned MP4 or subtitle file—all in one focused
              workflow.
            </p>
            <HomeHeroActions />
            <p className="mt-4 text-xs text-zinc-500">
              Start free · MP4, MOV, and WebM · SRT, VTT, and ASS exports
            </p>

            <div className="mt-9 flex flex-wrap gap-x-6 gap-y-3 border-t border-zinc-200 pt-5 text-sm text-zinc-600">
              <span className="inline-flex items-center gap-2">
                <AudioLines className="h-4 w-4 text-indigo-600" />
                Word-level timing
              </span>
              <span className="inline-flex items-center gap-2">
                <Palette className="h-4 w-4 text-indigo-600" />
                20 caption styles
              </span>
              <span className="inline-flex items-center gap-2">
                <Subtitles className="h-4 w-4 text-indigo-600" />
                Four export formats
              </span>
            </div>
          </div>

          <div className="mx-auto w-full max-w-xl">
            <div className="overflow-hidden rounded-2xl border border-white/15 bg-[#111827] shadow-2xl shadow-black/30">
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-3 sm:px-5">
                <div className="flex items-center gap-2 text-sm font-medium text-slate-200">
                  <Image
                    src="/capgen-logo.png"
                    alt="CapGen"
                    width={1310}
                    height={291}
                    className="h-4 w-[72px] object-contain"
                  />
                  <span className="text-xs text-slate-400">Studio</span>
                </div>
                <span className="rounded-full bg-white/[0.07] px-2.5 py-1 text-[10px] uppercase tracking-wide text-slate-300">
                  Product preview · sample
                </span>
              </div>

              <div className="grid sm:grid-cols-[1.1fr_0.9fr]">
                <div className="relative flex min-h-64 items-center justify-center overflow-hidden bg-[linear-gradient(145deg,#272c48,#1e293b_46%,#111827)] p-6 sm:min-h-[19rem]">
                  <div className="absolute left-5 top-5 flex items-center gap-1.5 rounded-full border border-white/15 bg-black/20 px-2.5 py-1 text-[10px] text-white/75">
                    <Mic2 className="h-3 w-3" />
                    PREVIEW
                  </div>
                  <div className="absolute bottom-5 left-5 right-5 rounded-xl border border-white/10 bg-black/20 p-4 backdrop-blur-sm">
                    <div className="flex items-center justify-between text-[10px] text-white/60">
                      <span>Sample clip</span>
                      <span>00:04 / 00:18</span>
                    </div>
                    <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/15">
                      <div className="h-full w-[28%] rounded-full bg-indigo-400" />
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                      <span
                        aria-hidden="true"
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-slate-900"
                      >
                        <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
                      </span>
                      <div className="flex-1 space-y-1.5">
                        <div className="h-1 rounded-full bg-white/15" />
                        <div className="h-1 w-2/3 rounded-full bg-indigo-300/70" />
                      </div>
                      <Scissors className="h-4 w-4 text-white/60" />
                    </div>
                  </div>
                  <div className="relative -mt-10 max-w-[90%] rounded-lg bg-black/55 px-4 py-3 text-center shadow-lg backdrop-blur-sm">
                    <p className="text-xs font-semibold uppercase leading-relaxed tracking-wide text-white sm:text-sm">
                      Create captions that keep
                      <span className="mx-1 rounded bg-indigo-500 px-1.5 py-0.5 text-white">
                        every word
                      </span>
                      in sync
                    </p>
                  </div>
                </div>

                <div className="border-t border-white/10 p-4 sm:border-l sm:border-t-0 sm:p-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-semibold text-white">Transcript</p>
                      <p className="mt-0.5 text-[10px] text-slate-400">Sample text · editable</p>
                    </div>
                    <span className="rounded-md bg-emerald-400/10 px-2 py-1 text-[10px] text-emerald-300">
                      Timed words
                    </span>
                  </div>
                  <div className="mt-5 space-y-2.5">
                    {[
                      ["00:00.4", "Create captions"],
                      ["00:01.2", "that keep every word"],
                      ["00:02.4", "in sync"],
                    ].map(([time, text], index) => (
                      <div
                        key={time}
                        className={`flex gap-2 rounded-lg border p-2.5 ${
                          index === 1
                            ? "border-indigo-400/40 bg-indigo-400/10"
                            : "border-white/[0.07] bg-white/[0.025]"
                        }`}
                      >
                        <span className="pt-0.5 font-mono text-[9px] text-indigo-200/70">
                          {time}
                        </span>
                        <span className="text-[11px] leading-4 text-slate-200">
                          {text}
                        </span>
                        <MousePointer2 className="ml-auto mt-0.5 h-3 w-3 shrink-0 text-slate-500" />
                      </div>
                    ))}
                  </div>
                  <div className="mt-5 border-t border-white/10 pt-4">
                    <div className="flex items-center justify-between text-[10px] text-slate-400">
                      <span>Caption style</span>
                      <span>1 of 20</span>
                    </div>
                    <div className="mt-2 flex gap-2">
                      <span className="rounded-md border border-indigo-400/50 bg-indigo-400/10 px-2.5 py-1.5 text-[10px] text-indigo-100">
                        Word Pop
                      </span>
                      <span className="rounded-md border border-white/10 px-2.5 py-1.5 text-[10px] text-slate-300">
                        Karaoke
                      </span>
                      <span className="rounded-md border border-white/10 px-2.5 py-1.5 text-[10px] text-slate-300">
                        Classic
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              <p className="border-t border-white/10 px-4 py-2.5 text-[10px] text-slate-500 sm:px-5">
                Illustrative interface preview. Transcript and video content shown are examples.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="border-b border-zinc-200 bg-white">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-y-5 px-4 py-6 sm:px-6 md:grid-cols-4">
          {[
            ["20", "caption styles"],
            ["11", "animation options"],
            ["4", "export formats"],
            ["3", "supported video types"],
          ].map(([value, label]) => (
            <div key={label} className="text-center md:border-r md:border-zinc-200 last:md:border-0">
              <p className="text-2xl font-semibold tracking-tight text-zinc-900">{value}</p>
              <p className="mt-0.5 text-xs text-zinc-500">{label}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-600">
            From upload to export
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-zinc-900 sm:text-4xl">
            A practical caption workflow, all in one place.
          </h2>
          <p className="mt-4 text-base leading-7 text-zinc-600">
            Create captions for short-form clips, tutorials, interviews, and
            other spoken video without juggling separate transcription and
            subtitle tools.
          </p>
        </div>
        <div className="mt-9 grid gap-4 md:grid-cols-3">
          {workflows.map(({ number, icon: Icon, title, description }) => (
            <article key={number} className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm shadow-zinc-900/[0.02]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold tracking-widest text-indigo-600">{number}</span>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <Icon className="h-5 w-5" />
                </span>
              </div>
              <h3 className="mt-6 text-lg font-semibold text-zinc-900">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-zinc-600">{description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="overflow-hidden bg-[#0b1020] py-16 text-white sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-300">Style the message</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Caption styles made for different kinds of video.</h2>
              <p className="mt-4 text-sm leading-6 text-slate-300 sm:text-base">Start with a preset, then make the typography, color, motion, and placement fit your footage.</p>
            </div>
            <Link href="/register" className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold text-white hover:text-indigo-200">Open the editor <ArrowRight className="h-4 w-4" /></Link>
          </div>
          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {CAPTION_PRESETS.slice(0, 6).map((preset, index) => (
              <article key={preset.slug} className="group overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] p-4 transition-colors hover:border-indigo-300/40 hover:bg-white/[0.07]">
                <div className={`flex min-h-32 items-center justify-center rounded-xl px-5 text-center ${index % 2 === 0 ? "bg-[linear-gradient(145deg,#334155,#111827)]" : "bg-[linear-gradient(145deg,#312e81,#111827)]"}`}>
                  <span
                    style={{
                      color: preset.config.textColor,
                      fontFamily: preset.config.fontFamily,
                      fontSize: `${Math.min(24, Math.max(18, preset.config.fontSize * 0.38))}px`,
                      fontWeight: preset.config.fontWeight,
                      fontStyle: preset.config.italic ? "italic" : "normal",
                      textTransform: preset.config.uppercase ? "uppercase" : "none",
                      letterSpacing: `${Math.min(1.5, preset.config.letterSpacing)}px`,
                      textShadow: `0 2px 8px ${preset.config.outlineColor}`,
                    }}
                    className="max-w-full break-words leading-tight"
                  >
                    Sample caption <span style={{ color: preset.config.highlightColor }}>style</span>
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 px-1 pt-3">
                  <div>
                    <h3 className="text-sm font-semibold text-white">{preset.name}</h3>
                    <p className="mt-0.5 text-xs text-slate-400">{preset.category} style</p>
                  </div>
                  <span className="rounded-full border border-white/10 px-2.5 py-1 text-[10px] text-slate-300">{preset.config.animation.replaceAll("_", " ")}</span>
                </div>
              </article>
            ))}
          </div>
          <p className="mt-4 text-[11px] text-slate-500">Sample text shown with preset typography and colors. Preview may vary with video dimensions.</p>
        </div>
      </section>

      <section className="bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-600">Built for control</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-zinc-900 sm:text-4xl">
                Make captions yours before they go live.
              </h2>
              <p className="mt-4 text-base leading-7 text-zinc-600">
                AI gives you a starting point. Keep the final say with an
                editable transcript, adjustable timing, and styles you can
                preview against your video.
              </p>
              <Link href="/video-caption-generator" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-indigo-700 hover:text-indigo-800">
                Explore the video caption workflow <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                { icon: AudioLines, title: "Word-level timing", body: "Use timed words to adjust caption cues around the speech." },
                { icon: WandSparkles, title: "20 caption presets", body: "Start with a style, then tune typography, colors, layout, and motion." },
                { icon: Languages, title: "Language options", body: "Set a transcription language or enable language detection." },
                { icon: ShieldCheck, title: "Review before export", body: "Correct names and wording in the transcript before rendering." },
                { icon: Zap, title: "Flexible exports", body: "Choose burned-in MP4 or standalone SRT, VTT, and ASS files." },
                { icon: Subtitles, title: "Readable grouping", body: "Regroup words into short phrases or sentence-based captions." },
              ].map(({ icon: Icon, title, body }) => (
                <article key={title} className="rounded-xl border border-zinc-200 bg-zinc-50/60 p-5">
                  <Icon className="h-5 w-5 text-indigo-600" />
                  <h3 className="mt-3 text-sm font-semibold text-zinc-900">{title}</h3>
                  <p className="mt-1.5 text-sm leading-6 text-zinc-600">{body}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section id="pricing" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-600">Plans</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-zinc-900 sm:text-4xl">Start free. Pick a plan when you need more.</h2>
          <p className="mt-4 text-base leading-7 text-zinc-600">Compare the monthly transcription, export, and resolution limits before you upload.</p>
        </div>
        <div className="mt-9 grid gap-5 md:grid-cols-3">
          {Object.values(PLAN_CATALOG).map((plan) => (
            <article
              key={plan.tier}
              className={`flex flex-col rounded-2xl border p-6 ${
                plan.tier === "PRO" ? "border-indigo-600 bg-white shadow-lg shadow-indigo-950/5 ring-1 ring-indigo-600" : "border-zinc-200 bg-white"
              }`}
            >
              <div>
                <h3 className="text-lg font-semibold text-zinc-900">{plan.name}</h3>
                <p className="mt-1 min-h-10 text-sm leading-5 text-zinc-600">{plan.description}</p>
                <p className="mt-5 flex items-baseline gap-1">
                  <span className="text-4xl font-semibold tracking-tight text-zinc-900">${plan.monthlyPriceUsd}</span>
                  <span className="text-sm text-zinc-500">/ month</span>
                </p>
                <ul className="mt-6 space-y-3">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2.5 text-sm text-zinc-700">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Link
                href="/register"
                className={`mt-7 inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${
                  plan.tier === "PRO" ? "bg-indigo-600 text-white hover:bg-indigo-700" : "border border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50"
                }`}
              >
                {plan.monthlyPriceUsd === 0 ? "Create a free account" : `Choose ${plan.name}`}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </article>
          ))}
        </div>
        <p className="mt-4 text-center text-xs text-zinc-500">Monthly limits apply. Review the plan details above before starting an export.</p>
      </section>

      <section className="border-y border-slate-800 bg-[#0b1020] py-16 text-white sm:py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <div className="text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-600">FAQ</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white">Questions about AI captions and exports</h2>
          </div>
          <div className="mt-8 divide-y divide-white/10 border-y border-white/10">
            {faqs.map((faq) => (
              <details key={faq.question} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left text-sm font-semibold text-white marker:content-none">
                  {faq.question}
                  <span className="text-lg font-normal text-indigo-600 transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 max-w-3xl pr-8 text-sm leading-6 text-slate-300">{faq.answer}</p>
              </details>
            ))}
          </div>
          <p className="mt-5 text-xs leading-5 text-slate-400">
            AI speech recognition is a draft, not a guarantee of perfect transcription. Always review captions for accuracy and accessibility before publishing.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-600">Explore CapGen</p>
            <h2 className="mt-3 text-2xl font-semibold tracking-tight text-zinc-900 sm:text-3xl">Caption and subtitle tools</h2>
          </div>
          <Link href="/blog" className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-700 hover:text-indigo-800">Read the guides <ArrowRight className="h-4 w-4" /></Link>
        </div>
        <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {seoLinks.map((item) => (
            <Link key={item.href} href={item.href} className="group rounded-xl border border-zinc-200 bg-white p-5 transition-colors hover:border-indigo-300 hover:bg-indigo-50/30">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-zinc-900">{item.title}</h3>
                <ArrowRight className="h-4 w-4 shrink-0 text-indigo-600 transition-transform group-hover:translate-x-0.5" />
              </div>
              <p className="mt-2 text-sm leading-5 text-zinc-600">{item.description}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="bg-[#0b1020] px-4 py-14 text-center text-white sm:px-6 sm:py-16">
        <div className="mx-auto max-w-2xl">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Give your next video captions people can follow.</h2>
          <p className="mt-4 text-sm leading-6 text-slate-300 sm:text-base">Create a free workspace, upload a short clip, and review the transcript in the studio.</p>
          <Link href="/register" className="mt-7 inline-flex items-center gap-2 rounded-lg bg-white px-5 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-indigo-50">
            Get started free <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </MarketingShell>
  );
}
