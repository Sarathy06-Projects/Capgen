import Link from "next/link";
import { HomeHeaderActions } from "@/components/home-cta";
import { BrandLogo } from "@/components/brand-logo";

export function MarketingShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-zinc-50 text-zinc-900">
      <header className="sticky top-0 z-50 border-b border-zinc-200/80 bg-[#fafafa]/95 backdrop-blur-md">
        <div className="mx-auto flex h-[4.5rem] max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6">
            <BrandLogo />

            <nav
              aria-label="Primary tools"
              className="hidden items-center gap-6 text-sm text-zinc-600 md:flex"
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

      <footer className="border-t border-zinc-200 bg-[#fafafa] py-12 text-sm text-zinc-600">
        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-8 px-4 sm:px-6 lg:grid-cols-4 lg:px-8">
          <div>
            <BrandLogo size="small" className="mb-3" />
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
