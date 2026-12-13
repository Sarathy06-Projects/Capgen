import Link from "next/link";
import {
  ArrowRight,
  AudioLines,
  Languages,
  ShieldCheck,
  Subtitles,
  WandSparkles,
  Zap,
} from "lucide-react";
import { PLAN_CATALOG } from "@/lib/plans";
import { CAPTION_PRESETS } from "@/lib/caption-engine";
import { PricingSection } from "@/components/pricing/pricing-section";
import { HomeHeroActions } from "@/components/home-cta";

const faqs = [
  {
    question: "What video formats can I upload?",
    answer:
      "CapGen accepts MP4, MOV, and WebM video files. Upload size, duration, and storage limits depend on your plan.",
  },
  {
    question: "Can I edit captions after transcription?",
    answer:
      "Yes. Review the transcript, edit words and timing, regroup captions, and preview styles before exporting.",
  },
  {
    question: "Which caption and subtitle exports are available?",
    answer:
      "Export a captioned MP4 or download subtitle files in SRT, VTT, and ASS formats. MP4 resolution and monthly export limits depend on your plan.",
  },
  {
    question: "Does AI transcription need review?",
    answer:
      "Speech recognition may miss names or struggle with accents, background noise, and overlapping voices. CapGen keeps the transcript editable so you can review it before export.",
  },
  {
    question: "What is included in the Starter plan?",
    answer:
      "Starter includes 3 transcription minutes and 3 video exports per month, up to 720p MP4 export, and 6 starter caption styles. See the plan cards for the current limits.",
  },
  {
    question: "Can I use captions on vertical and horizontal video?",
    answer:
      "Yes. The editor and renderer preserve the source aspect ratio for vertical and horizontal video.",
  },
];

const seoLinks = [
  {
    href: "/free-caption-generator",
    title: "Free Caption Generator",
    description: "Create captions for a short clip and explore the Starter plan.",
  },
  {
    href: "/ai-subtitle-generator",
    title: "AI Subtitle Generator",
    description: "Turn spoken audio into an editable, timed transcript.",
  },
  {
    href: "/video-caption-generator",
    title: "Video Caption Generator",
    description: "Style burned-in captions for vertical and horizontal videos.",
  },
  {
    href: "/video-to-text",
    title: "Video to Text",
    description: "Create a transcript from speech in a video.",
  },
  {
    href: "/srt-subtitle-generator",
    title: "SRT Subtitle Generator",
    description: "Create SubRip subtitle files for common video workflows.",
  },
  {
    href: "/blog",
    title: "Captioning Guides",
    description: "Read practical guides about captions, subtitles, and exports.",
  },
];

export function HomePageContent() {
  return (
    <>
      <section className="relative overflow-hidden border-b border-zinc-200 bg-[linear-gradient(135deg,#ecfdf5_0%,#fefce8_52%,#fff1f2_100%)] text-zinc-900">
        <div className="mx-auto max-w-6xl px-4 pb-14 pt-12 sm:px-6 sm:pb-20 sm:pt-16 lg:px-8">
          <div className="mx-auto flex max-w-4xl flex-col items-start gap-5 text-left sm:items-center sm:gap-6 sm:text-center">
            <h1 className="w-full max-w-4xl text-balance text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
              AI caption generator for{" "}
              <span className="relative mx-1 inline-block border-2 border-indigo-600 bg-indigo-50/80 px-2.5 py-1">
                studio-ready
                <span className="absolute -left-1.5 -top-1.5 h-2.5 w-2.5 border-2 border-indigo-600 bg-white" />
                <span className="absolute -right-1.5 -top-1.5 h-2.5 w-2.5 border-2 border-indigo-600 bg-white" />
                <span className="absolute -bottom-1.5 -left-1.5 h-2.5 w-2.5 border-2 border-indigo-600 bg-white" />
                <span className="absolute -bottom-1.5 -right-1.5 h-2.5 w-2.5 border-2 border-indigo-600 bg-white" />
              </span>{" "}
              video captions and subtitles.
            </h1>
            <p className="w-full max-w-3xl text-pretty text-base leading-7 text-zinc-600 sm:text-lg sm:leading-8">
              Upload MP4, MOV, or WebM video. Generate timed captions, edit the
              transcript and style, then export a captioned MP4 or SRT, VTT, and
              ASS subtitles.
            </p>
            <HomeHeroActions singleRow />
            <p className="w-full max-w-xl text-left text-xs leading-5 text-zinc-500 sm:text-center">
              Start free <span aria-hidden="true">·</span> Edit before export{" "}
              <span aria-hidden="true">·</span> Monthly limits shown up front
            </p>
          </div>

        </div>
      </section>

      <section id="styles" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-600">Caption presets</p><h2 className="mt-3 text-balance text-3xl font-bold tracking-tight text-zinc-900 sm:text-4xl">Explore the styles inside CapGen.</h2></div><p className="max-w-md text-sm leading-6 text-zinc-600">Preview sample typography and color treatments, then choose a preset in the editor and customize it for your video.</p></div>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CAPTION_PRESETS.slice(0, 4).map((preset, index) => <article key={preset.slug} className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-[0_12px_32px_-12px_rgba(15,17,21,0.08)]"><div className={`flex min-h-32 items-center justify-center overflow-hidden rounded-xl px-4 text-center ${index % 2 === 0 ? "bg-zinc-950" : "bg-[linear-gradient(145deg,#e0e7ff,#f8fafc)]"}`}><span style={{ color: index % 2 === 0 ? preset.config.textColor : "#18181b", fontFamily: preset.config.fontFamily, fontSize: `${Math.min(24, Math.max(16, preset.config.fontSize * 0.38))}px`, fontWeight: preset.config.fontWeight, fontStyle: preset.config.italic ? "italic" : "normal", textTransform: preset.config.uppercase ? "uppercase" : "none", letterSpacing: `${Math.min(1.5, preset.config.letterSpacing)}px`, textShadow: index % 2 === 0 ? `0 2px 8px ${preset.config.outlineColor}` : "none" }} className="max-w-full break-words leading-tight">Make every <span style={{ color: index % 2 === 0 ? preset.config.highlightColor : "#4f46e5" }}>word</span> clear</span></div><div className="flex items-center justify-between gap-3 px-1 pt-3"><div><h3 className="text-sm font-semibold text-zinc-900">{preset.name}</h3><p className="mt-0.5 text-xs text-zinc-500">{preset.category} style</p></div><span className="rounded-full bg-zinc-100 px-2.5 py-1 text-[10px] text-zinc-600">{preset.config.animation.replaceAll("_", " ")}</span></div></article>)}
        </div>
        <p className="mt-4 text-center text-xs text-zinc-500">Examples are illustrative; appearance may vary with video dimensions and the selected style.</p>
      </section>

      <section className="bg-white py-14 sm:py-18">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8"><div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:items-start"><div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-600">Made for control</p><h2 className="mt-3 text-balance text-3xl font-bold tracking-tight text-zinc-900 sm:text-4xl">Make captions yours before they go live.</h2><p className="mt-4 text-base leading-7 text-zinc-600">AI gives you a starting point. Keep the final say with an editable transcript, adjustable timing, and styles you can preview against your video.</p><Link href="/video-caption-generator" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-indigo-700 hover:text-indigo-800">Explore the video caption workflow <ArrowRight className="h-4 w-4" /></Link></div><div className="grid gap-3 sm:grid-cols-2">{[{ icon: AudioLines, title: "Word-level timing", body: "Adjust caption cues around the spoken words." }, { icon: WandSparkles, title: "Caption presets", body: "Tune typography, color, layout, and motion." }, { icon: Languages, title: "Language options", body: "Set a transcription language or enable detection." }, { icon: ShieldCheck, title: "Review before export", body: "Correct wording in the transcript before rendering." }, { icon: Zap, title: "Flexible exports", body: "Choose a captioned MP4 or subtitle files." }, { icon: Subtitles, title: "Readable grouping", body: "Regroup words into phrases and captions." }].map(({ icon: Icon, title, body }) => <article key={title} className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-5"><Icon className="h-5 w-5 text-indigo-600" /><h3 className="mt-3 text-sm font-semibold text-zinc-900">{title}</h3><p className="mt-1.5 text-sm leading-6 text-zinc-600">{body}</p></article>)}</div></div></div>
      </section>

      <PricingSection plans={Object.values(PLAN_CATALOG)} />

      <section className="border-y border-zinc-200 bg-zinc-950 py-16 text-white sm:py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6"><div className="text-center"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-300">FAQ</p><h2 className="mt-3 text-balance text-3xl font-bold tracking-tight sm:text-4xl">Questions about captions and exports</h2></div><div className="mt-8 space-y-2">{faqs.map((faq) => <details key={faq.question} className="group rounded-xl border border-white/10 bg-white/[0.045] px-5 py-4"><summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left text-sm font-semibold text-white marker:content-none">{faq.question}<span className="text-xl font-normal text-indigo-300 transition-transform group-open:rotate-45">+</span></summary><p className="mt-3 max-w-3xl pr-8 text-sm leading-6 text-zinc-300">{faq.answer}</p></details>)}</div><p className="mt-5 text-xs leading-5 text-zinc-400">AI speech recognition is a draft, not a guarantee of perfect transcription. Review captions for accuracy and accessibility before publishing.</p></div>
      </section>

      <section id="tools" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8"><div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-600">Explore CapGen</p><h2 className="mt-3 text-3xl font-bold tracking-tight text-zinc-900 sm:text-4xl">Caption and subtitle tools</h2></div><Link href="/blog" className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-700 hover:text-indigo-800">Read the guides <ArrowRight className="h-4 w-4" /></Link></div><div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{seoLinks.map((item) => <Link key={item.href} href={item.href} className="group rounded-xl border border-zinc-200 bg-white p-5 transition-colors hover:border-indigo-300 hover:bg-indigo-50/30"><div className="flex items-center justify-between gap-3"><h3 className="text-sm font-semibold text-zinc-900">{item.title}</h3><ArrowRight className="h-4 w-4 shrink-0 text-indigo-600 transition-transform group-hover:translate-x-0.5" /></div><p className="mt-2 text-sm leading-5 text-zinc-600">{item.description}</p></Link>)}</div></section>

      <section className="px-4 pb-16 sm:px-6 sm:pb-20"><div className="mx-auto max-w-6xl overflow-hidden rounded-3xl border border-zinc-200 bg-[radial-gradient(circle_at_15%_10%,rgba(99,234,180,0.26),transparent_35%),radial-gradient(circle_at_85%_90%,rgba(129,140,248,0.20),transparent_38%),#fafafa] px-6 py-12 text-center sm:px-12 sm:py-16"><div className="mx-auto inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white/80 px-3.5 py-1.5 text-xs font-medium text-zinc-700"><Zap className="h-3.5 w-3.5 text-indigo-600" />A clear workflow, from speech to subtitles</div><h2 className="mx-auto mt-5 max-w-3xl text-balance text-3xl font-bold tracking-tight text-zinc-900 sm:text-4xl">Turn raw footage into captions ready for your next edit.</h2><p className="mx-auto mt-4 max-w-2xl text-sm leading-6 text-zinc-600 sm:text-base">Create a free workspace, upload a short clip, and review the transcript in the studio.</p><Link href="/register" className="mt-7 inline-flex items-center gap-2 rounded-full bg-zinc-950 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-indigo-700">Get started free <ArrowRight className="h-4 w-4" /></Link></div></section>
    </>
  );
}
