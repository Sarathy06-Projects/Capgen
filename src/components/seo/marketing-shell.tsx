import Link from "next/link";
import { Captions } from "lucide-react";
import { HomeHeaderActions } from "@/components/home-cta";

export function MarketingShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-zinc-50 text-zinc-900">
      <header className="border-b border-zinc-200 bg-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <Link
              href="/"
              className="flex items-center gap-2 font-semibold text-lg"
            >
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
                <Captions className="h-4 w-4" />
              </span>
              <span>CapGen</span>
            </Link>

            <nav
              aria-label="Primary tools"
              className="hidden md:flex items-center gap-4 text-sm text-zinc-600"
            >
              <Link
                href="/free-caption-generator"
                className="hover:text-zinc-900 transition-colors"
              >
                Free Captions
              </Link>
              <Link
                href="/ai-subtitle-generator"
                className="hover:text-zinc-900 transition-colors"
              >
                AI Subtitles
              </Link>
              <Link
                href="/video-to-text"
                className="hover:text-zinc-900 transition-colors"
              >
                Video to Text
              </Link>
              <Link
                href="/blog"
                className="hover:text-zinc-900 transition-colors"
              >
                Guides
              </Link>
            </nav>
          </div>

          <HomeHeaderActions />
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-zinc-200 bg-white py-12 text-sm text-zinc-600">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-2 sm:grid-cols-4 gap-8">
          <div>
            <div className="flex items-center gap-2 font-semibold text-zinc-900 mb-3">
              <Captions className="h-4 w-4 text-indigo-600" />
              <span>CapGen</span>
            </div>
            <p className="text-xs text-zinc-500 leading-relaxed">
              AI-powered video captioning, word-level speech transcription, and
              FFmpeg subtitle rendering.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-zinc-900 mb-3 text-xs uppercase tracking-wider">
              Caption &amp; Subtitle Tools
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/" className="hover:text-zinc-900">
                  AI Caption Generator
                </Link>
              </li>
              <li>
                <Link
                  href="/free-caption-generator"
                  className="hover:text-zinc-900"
                >
                  Free Caption Generator
                </Link>
              </li>
              <li>
                <Link
                  href="/ai-subtitle-generator"
                  className="hover:text-zinc-900"
                >
                  AI Subtitle Generator
                </Link>
              </li>
              <li>
                <Link
                  href="/video-caption-generator"
                  className="hover:text-zinc-900"
                >
                  Video Caption Generator
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-semibold text-zinc-900 mb-3 text-xs uppercase tracking-wider">
              Formats &amp; Transcription
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/video-to-text" className="hover:text-zinc-900">
                  Video to Text
                </Link>
              </li>
              <li>
                <Link
                  href="/srt-subtitle-generator"
                  className="hover:text-zinc-900"
                >
                  SRT Subtitle Generator
                </Link>
              </li>
              <li>
                <Link
                  href="/vtt-subtitle-generator"
                  className="hover:text-zinc-900"
                >
                  VTT Subtitle Generator
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-semibold text-zinc-900 mb-3 text-xs uppercase tracking-wider">
              Resources
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/blog" className="hover:text-zinc-900">
                  Captioning Guides
                </Link>
              </li>
              <li>
                <Link href="/register" className="hover:text-zinc-900">
                  Create Free Account
                </Link>
              </li>
              <li>
                <Link href="/login" className="hover:text-zinc-900">
                  Sign In
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </footer>
    </div>
  );
}
