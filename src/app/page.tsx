import Link from "next/link";
import {
  Captions,
  Upload,
  Sparkles,
  Download,
  Check,
  Sliders,
  Film,
} from "lucide-react";
import { PLAN_CATALOG } from "@/lib/plans";
import { HomeHeaderActions, HomeHeroActions } from "@/components/home-cta";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900">
      <header className="border-b border-zinc-200 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 font-semibold text-lg">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <Captions className="h-4 w-4" />
            </span>
            <span>CapGen</span>
          </Link>
          <HomeHeaderActions />
        </div>
      </header>

      <main>
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-16 pb-14">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-700 mb-5">
              <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
              Word-level AI transcription &amp; FFmpeg ASS rendering
            </span>
            <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-zinc-900 leading-[1.12]">
              Studio-grade animated captions for every video you publish.
            </h1>
            <p className="mt-5 text-lg text-zinc-600 leading-relaxed max-w-2xl">
              Upload MP4, MOV, or WebM videos. Automatically transcribe speech with word-level
              timestamps, customize from 20+ animated presets in a real-time timeline editor,
              and export crisp H.264 MP4s or SRT, VTT, and ASS subtitles.
            </p>
            <HomeHeroActions />
          </div>

          <div className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="rounded-xl border border-zinc-200 bg-white p-6">
              <div className="h-9 w-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4">
                <Upload className="h-4 w-4" />
              </div>
              <h2 className="font-semibold text-zinc-900">1. Direct Upload &amp; AI Speech</h2>
              <p className="mt-1.5 text-sm text-zinc-600 leading-relaxed">
                Direct-to-R2 uploads with FFprobe inspection and Deepgram Nova-2 word-level
                timestamps, punctuation, and speaker diarization.
              </p>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-white p-6">
              <div className="h-9 w-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4">
                <Sliders className="h-4 w-4" />
              </div>
              <h2 className="font-semibold text-zinc-900">2. Style &amp; Timeline Editor</h2>
              <p className="mt-1.5 text-sm text-zinc-600 leading-relaxed">
                20+ presets, 11 synchronized animations, live 60fps preview, word/timestamp
                editing, and intelligent caption grouping.
              </p>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-white p-6">
              <div className="h-9 w-9 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4">
                <Film className="h-4 w-4" />
              </div>
              <h2 className="font-semibold text-zinc-900">3. Burned-in MP4 &amp; Subtitles</h2>
              <p className="mt-1.5 text-sm text-zinc-600 leading-relaxed">
                Dedicated FFmpeg + libass worker renders up to original resolution with
                preserved aspect ratio, or export SRT, VTT, and ASS instantly.
              </p>
            </div>
          </div>
        </section>

        <section className="border-t border-zinc-200 bg-white py-14">
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <h2 className="text-2xl font-semibold tracking-tight text-zinc-900">
              Simple, transparent plans
            </h2>
            <p className="mt-1 text-sm text-zinc-600">
              Start free and upgrade when your publishing volume grows.
            </p>

            <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
              {Object.values(PLAN_CATALOG).map((plan) => (
                <div
                  key={plan.tier}
                  className={`rounded-xl border p-6 flex flex-col justify-between ${
                    plan.tier === "PRO"
                      ? "border-indigo-600 ring-1 ring-indigo-600 bg-white"
                      : "border-zinc-200 bg-zinc-50/50"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <h3 className="font-semibold text-zinc-900">{plan.name}</h3>
                      {plan.tier === "PRO" && (
                        <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                          Popular
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-zinc-600">{plan.description}</p>
                    <div className="mt-4 flex items-baseline gap-1">
                      <span className="text-3xl font-semibold text-zinc-900">
                        ${plan.monthlyPriceUsd}
                      </span>
                      <span className="text-xs text-zinc-500">/ month</span>
                    </div>
                    <ul className="mt-5 space-y-2.5">
                      {plan.features.map((feat) => (
                        <li
                          key={feat}
                          className="flex items-start gap-2 text-sm text-zinc-700"
                        >
                          <Check className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <Link
                    href="/register"
                    className={`mt-6 inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                      plan.tier === "PRO"
                        ? "bg-indigo-600 text-white hover:bg-indigo-700"
                        : "border border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-100"
                    }`}
                  >
                    <Download className="h-3.5 w-3.5" />
                    {plan.monthlyPriceUsd === 0 ? "Get started" : `Choose ${plan.name}`}
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
