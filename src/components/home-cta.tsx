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
        className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition-colors"
      >
        Open Dashboard
        <ArrowRight className="h-4 w-4" />
      </Link>
    );
  }

  return (
    <div className="flex items-center gap-3">
      <Link
        href="/login"
        className="rounded-lg px-3.5 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 transition-colors"
      >
        Sign in
      </Link>
      <Link
        href="/register"
        className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition-colors"
      >
        Start free
        <ArrowRight className="h-4 w-4" />
      </Link>
    </div>
  );
}

export function HomeHeroActions() {
  const { data: session } = useSession();
  const isAuthed = Boolean(session?.user);

  return (
    <div className="mt-8 flex flex-wrap items-center gap-3">
      <Link
        href={isAuthed ? "/upload" : "/register"}
        className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 transition-colors"
      >
        Upload a video
        <ArrowRight className="h-4 w-4" />
      </Link>
      <Link
        href={isAuthed ? "/dashboard" : "/login"}
        className="inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-5 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100 transition-colors"
      >
        {isAuthed ? "Go to projects" : "Sign in to workspace"}
      </Link>
    </div>
  );
}
