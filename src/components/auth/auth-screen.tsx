"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";

const desktopMotionPreference =
  "(min-width: 1024px) and (prefers-reduced-motion: no-preference)";

function subscribeToDesktopMotionPreference(onChange: () => void) {
  const mediaQuery = window.matchMedia(desktopMotionPreference);
  mediaQuery.addEventListener("change", onChange);
  return () => mediaQuery.removeEventListener("change", onChange);
}

function getDesktopMotionPreference() {
  return window.matchMedia(desktopMotionPreference).matches;
}

export function AuthScreen({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  const showVideo = useSyncExternalStore(
    subscribeToDesktopMotionPreference,
    getDesktopMotionPreference,
    () => false
  );

  return (
    <main className="flex min-h-screen flex-col bg-white lg:grid lg:min-h-svh lg:grid-cols-2">
      <aside
        role="img"
        aria-label="Video creator speaking to a camera in a home studio"
        className="auth-visual relative order-1 hidden overflow-hidden lg:order-2 lg:block lg:min-h-svh"
      >
        {showVideo ? (
          <video
            aria-hidden="true"
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            poster="/auth-creator-poster.webp"
            className="auth-video absolute inset-0 h-full w-full object-cover"
          >
            <source src="/auth-creator.mp4" type="video/mp4" />
          </video>
        ) : null}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-slate-950/5 to-slate-950/10" />
        <div className="absolute inset-x-0 bottom-0 p-6 text-white sm:p-8 lg:p-10 xl:p-14">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/20 bg-black/20 px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.16em] text-white/90 backdrop-blur-sm">
            <span className="h-1.5 w-1.5 rounded-full bg-indigo-300" />
            CapGen Studio
          </div>
          <p className="max-w-lg text-2xl font-semibold leading-tight tracking-tight sm:text-3xl lg:text-4xl">
            From spoken words to captions that feel like yours.
          </p>
          <p className="mt-3 max-w-md text-sm leading-6 text-white/80">
            Edit the transcript, tune the timing, and shape the style before you
            export.
          </p>
        </div>
      </aside>

      <section className="order-2 flex min-h-screen flex-1 flex-col bg-white px-5 sm:px-10 lg:order-1 lg:min-h-svh lg:px-12 xl:px-16">
        <header className="flex items-center justify-between gap-4 py-5 sm:py-7">
          <BrandLogo />
          <Link href="/" className="text-xs font-medium text-slate-500 transition-colors hover:text-indigo-700 sm:text-sm">
            Back to website <span aria-hidden="true">↗</span>
          </Link>
        </header>

        <div className="flex flex-1 items-center justify-center py-10 sm:py-12 lg:py-16">
          <div className="w-full max-w-[390px]">
            <div className="mb-7">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-600">Your editing workspace</p>
              <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 sm:text-[2rem]">{title}</h1>
              <p className="mt-2 text-sm leading-6 text-slate-500">{description}</p>
            </div>
            {children}
          </div>
        </div>

        <footer className="flex flex-col gap-2 border-t border-slate-100 py-4 text-[11px] text-slate-400 sm:flex-row sm:items-center sm:justify-between sm:py-5">
          <span>© 2026 CapGen. Make every word count.</span>
          <span className="inline-flex items-center gap-1.5">Secure account access <ArrowRight className="h-3 w-3" /></span>
        </footer>
      </section>
    </main>
  );
}

export function GoogleSignInButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-700 shadow-sm shadow-slate-950/[0.02] transition hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
    >
      <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" aria-hidden="true">
        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
      </svg>
      Continue with Google
    </button>
  );
}

export function AuthDivider() {
  return (
    <div className="my-6 flex items-center gap-3" aria-hidden="true">
      <div className="h-px flex-1 bg-slate-200" />
      <span className="text-[10px] font-medium uppercase tracking-[0.18em] text-slate-400">or continue with email</span>
      <div className="h-px flex-1 bg-slate-200" />
    </div>
  );
}

export function AuthError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700">
      {message}
    </div>
  );
}
