"use client";

import Link from "next/link";
import { useSession } from "next-auth/react";
import { ArrowRight } from "lucide-react";

export function HomeHeaderActions() {
  const { data: session } = useSession();

  if (session?.user) {
    return (
      <Link
        href="/dashboard"
        className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-indigo-700 sm:px-4 sm:text-sm"
      >
        <span className="sm:hidden">Dashboard</span>
        <span className="hidden sm:inline">Open Dashboard</span>
        <ArrowRight className="h-4 w-4" />
      </Link>
    );
  }

  return (
    <div className="flex items-center gap-3">
      <Link
        href="/login"
        className="hidden rounded-lg px-3.5 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-100 sm:inline-flex"
      >
        Sign in
      </Link>
      <Link
        href="/register"
        className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-indigo-700 sm:px-4 sm:text-sm"
      >
        Start free
        <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}

export function HomeHeroActions({ singleRow = false }: { singleRow?: boolean }) {
  const { data: session } = useSession();
  const isAuthed = Boolean(session?.user);

  return (
    <div
      className={`mt-8 flex items-center gap-2 ${singleRow ? "flex-nowrap justify-start sm:justify-center" : "flex-wrap justify-start gap-3"}`}
    >
      <Link
        href={isAuthed ? "/upload" : "/register"}
        className={`inline-flex items-center rounded-lg bg-indigo-600 font-medium text-white transition-colors hover:bg-indigo-700 ${singleRow ? "shrink-0 gap-1.5 whitespace-nowrap px-3 py-2.5 text-sm max-[360px]:gap-1 max-[360px]:px-2 max-[360px]:py-2 max-[360px]:text-xs sm:gap-2 sm:px-5 sm:py-2.5" : "gap-2 px-5 py-2.5 text-sm"}`}
      >
        Upload a video
        <ArrowRight className="h-4 w-4" />
      </Link>
      <Link
        href={isAuthed ? "/dashboard" : "/login"}
        className={`inline-flex items-center rounded-lg border border-zinc-200 bg-white font-medium text-zinc-700 transition-colors hover:bg-zinc-100 ${singleRow ? "shrink-0 gap-1.5 whitespace-nowrap px-3 py-2.5 text-sm max-[360px]:gap-1 max-[360px]:px-2 max-[360px]:py-2 max-[360px]:text-xs sm:gap-2 sm:px-5 sm:py-2.5" : "gap-2 px-5 py-2.5 text-sm"}`}
      >
        {isAuthed ? "Go to projects" : "Sign in to workspace"}
      </Link>
    </div>
  );
}
