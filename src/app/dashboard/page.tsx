"use client";

import { useEffect, useLayoutEffect, useState, useCallback, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { AppShell } from "@/components/app-shell";
import {
  Plus,
  Film,
  Clock,
  Copy,
  Trash2,
  Pencil,
  ExternalLink,
  AlertCircle,
  Loader2,
  CheckCircle2,
  HardDrive,
  Sparkles,
} from "lucide-react";

interface ProjectItem {
  id: string;
  title: string;
  status: string;
  language: string;
  detectedLanguage: string | null;
  duration: number | null;
  aspectRatio: string | null;
  thumbnailUrl: string | null;
  createdAt: string;
  updatedAt: string;
  _count: { captionGroups: number; exports: number };
}

interface QuotaInfo {
  tier: string;
  entitlements: {
    name: string;
    monthlyTranscriptionMinutes: number;
    monthlyExports: number;
    maxStorageBytes: number;
  };
  usage: {
    transcriptionMinutes: number;
    exportsCount: number;
    storageBytes: number;
    projectCount: number;
  };
}

type FilterTab = "all" | "recent" | "processing" | "completed" | "failed";

function formatDuration(sec: number | null): string {
  if (!sec) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 * 1024 * 1024)
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function statusBadge(status: string) {
  const map: Record<string, { label: string; cls: string }> = {
    pending: { label: "Pending", cls: "bg-zinc-100 text-zinc-700 border-zinc-200" },
    uploading: { label: "Uploading", cls: "bg-blue-50 text-blue-700 border-blue-200" },
    uploaded: { label: "Queued", cls: "bg-amber-50 text-amber-700 border-amber-200" },
    extracting_audio: {
      label: "Extracting Audio",
      cls: "bg-amber-50 text-amber-700 border-amber-200",
    },
    transcribing: {
      label: "Transcribing",
      cls: "bg-indigo-50 text-indigo-700 border-indigo-200",
    },
    generating_captions: {
      label: "Generating Captions",
      cls: "bg-indigo-50 text-indigo-700 border-indigo-200",
    },
    ready_for_editing: {
      label: "Ready to Edit",
      cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
    },
    rendering: {
      label: "Rendering MP4",
      cls: "bg-indigo-50 text-indigo-700 border-indigo-200",
    },
    completed: {
      label: "Completed",
      cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
    },
    failed: { label: "Failed", cls: "bg-red-50 text-red-700 border-red-200" },
    cancelled: { label: "Cancelled", cls: "bg-zinc-100 text-zinc-600 border-zinc-200" },
  };
  const info = map[status] ?? {
    label: status,
    cls: "bg-zinc-100 text-zinc-700 border-zinc-200",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${info.cls}`}
    >
      {info.label}
    </span>
  );
}

export default function DashboardPage() {
  const { data: session, status: authStatus } = useSession();
  const router = useRouter();
  const currentUserId = session?.user?.id;
  const activeUserId = useRef(currentUserId);
  useLayoutEffect(() => {
    activeUserId.current = currentUserId;
  }, [currentUserId]);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [quota, setQuota] = useState<QuotaInfo | null>(null);
  const [dataUserId, setDataUserId] = useState<string | null>(null);
  const [tab, setTab] = useState<FilterTab>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");

  useEffect(() => {
    if (authStatus === "unauthenticated") {
      router.replace("/login");
    }
  }, [authStatus, router]);

  const fetchProjects = useCallback(async (signal?: AbortSignal) => {
    const requestedUserId = currentUserId;
    if (!requestedUserId) return;

    try {
      setError(null);
      const query =
        tab === "all" || tab === "recent" ? "" : `?status=${tab}`;
      const res = await fetch(`/api/projects${query}`, {
        cache: "no-store",
        signal,
      });
      if (!res.ok) {
        throw new Error("Failed to load projects");
      }
      const data = await res.json();
      if (signal?.aborted || activeUserId.current !== requestedUserId) return;
      let list: ProjectItem[] = data.projects ?? [];
      if (tab === "recent") {
        list = list.slice(0, 6);
      }
      setProjects(list);
      setQuota(data.quota ?? null);
      setDataUserId(requestedUserId);
    } catch (err) {
      if (signal?.aborted || activeUserId.current !== requestedUserId) return;
      setDataUserId(requestedUserId);
      setError(err instanceof Error ? err.message : "Failed to load dashboard.");
    } finally {
      if (!signal?.aborted && activeUserId.current === requestedUserId) {
        setLoading(false);
      }
    }
  }, [currentUserId, tab]);

  useEffect(() => {
    const controller = new AbortController();

    queueMicrotask(() => {
      if (controller.signal.aborted) return;

      // Clear account-scoped dashboard data before loading the active session.
      setProjects([]);
      setQuota(null);
      setDataUserId(null);
      setError(null);
      setToast(null);

      if (authStatus === "authenticated" && session?.user?.id) {
        setLoading(true);
        void fetchProjects(controller.signal);
      } else {
        setLoading(authStatus === "loading");
      }
    });

    return () => controller.abort();
  }, [authStatus, fetchProjects, session?.user?.id]);

  const hasCurrentAccountData =
    authStatus === "authenticated" &&
    Boolean(currentUserId) &&
    dataUserId === currentUserId;
  const visibleProjects = hasCurrentAccountData ? projects : [];
  const visibleQuota = hasCurrentAccountData ? quota : null;
  const visibleError = hasCurrentAccountData ? error : null;
  const isLoading =
    authStatus === "loading" ||
    loading ||
    (authStatus === "authenticated" && !hasCurrentAccountData);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }

  async function handleRename(id: string) {
    if (!renameValue.trim()) return;
    const res = await fetch(`/api/projects/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: renameValue.trim() }),
    });
    if (res.ok) {
      setRenamingId(null);
      showToast("Project renamed.");
      fetchProjects();
    }
  }

  async function handleDuplicate(id: string) {
    const res = await fetch(`/api/projects/${id}/duplicate`, {
      method: "POST",
    });
    if (res.ok) {
      showToast("Project duplicated.");
      fetchProjects();
    }
  }

  async function handleDelete(id: string, title: string) {
    if (!confirm(`Delete "${title}" and all associated media?`)) return;
    const res = await fetch(`/api/projects/${id}`, { method: "DELETE" });
    if (res.ok) {
      showToast("Project deleted.");
      fetchProjects();
    }
  }

  return (
    <AppShell>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
              Welcome back{session?.user?.name ? `, ${session.user.name.split(" ")[0]}` : ""}
            </h1>
            <p className="mt-1 text-sm text-zinc-600">
              Manage your captioned videos, check processing jobs, and export MP4s.
            </p>
          </div>

          <Link
            href="/upload"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 transition-colors"
          >
            <Plus className="h-4 w-4" />
            New Project
          </Link>
        </div>

        {/* Usage & Plan Stats */}
        {visibleQuota && (
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl border border-zinc-200 bg-white p-4">
              <div className="flex items-center justify-between text-xs text-zinc-500">
                <span>Account Plan</span>
                <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
              </div>
              <div className="mt-1.5 flex items-baseline justify-between">
                <span className="text-lg font-semibold text-zinc-900">
                  {visibleQuota.entitlements.name}
                </span>
                <Link
                  href="/billing"
                  className="text-xs font-medium text-indigo-600 hover:underline"
                >
                  Manage
                </Link>
              </div>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-white p-4">
              <div className="flex items-center justify-between text-xs text-zinc-500">
                <span>Transcription Minutes</span>
                <Clock className="h-3.5 w-3.5 text-zinc-400" />
              </div>
              <p className="mt-1.5 text-lg font-semibold text-zinc-900">
                {visibleQuota.usage.transcriptionMinutes.toFixed(1)}{" "}
                <span className="text-xs font-normal text-zinc-500">
                  / {visibleQuota.entitlements.monthlyTranscriptionMinutes} min
                </span>
              </p>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-white p-4">
              <div className="flex items-center justify-between text-xs text-zinc-500">
                <span>Monthly Exports</span>
                <Film className="h-3.5 w-3.5 text-zinc-400" />
              </div>
              <p className="mt-1.5 text-lg font-semibold text-zinc-900">
                {visibleQuota.usage.exportsCount}{" "}
                <span className="text-xs font-normal text-zinc-500">
                  / {visibleQuota.entitlements.monthlyExports}
                </span>
              </p>
            </div>

            <div className="rounded-xl border border-zinc-200 bg-white p-4">
              <div className="flex items-center justify-between text-xs text-zinc-500">
                <span>Storage Used</span>
                <HardDrive className="h-3.5 w-3.5 text-zinc-400" />
              </div>
              <p className="mt-1.5 text-lg font-semibold text-zinc-900">
                {formatBytes(visibleQuota.usage.storageBytes)}{" "}
                <span className="text-xs font-normal text-zinc-500">
                  / {formatBytes(visibleQuota.entitlements.maxStorageBytes)}
                </span>
              </p>
            </div>
          </div>
        )}

        {/* Filter Tabs */}
        <div className="mt-7 flex items-center gap-1 border-b border-zinc-200 overflow-x-auto">
          {(
            [
              { id: "all", label: "All Projects" },
              { id: "recent", label: "Recent" },
              { id: "processing", label: "Processing" },
              { id: "completed", label: "Completed" },
              { id: "failed", label: "Failed" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3.5 py-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                tab === item.id
                  ? "border-indigo-600 text-indigo-600"
                  : "border-transparent text-zinc-600 hover:text-zinc-900"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {toast && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
            <CheckCircle2 className="h-4 w-4" />
            <span>{toast}</span>
          </div>
        )}

        {visibleError && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            <AlertCircle className="h-4 w-4" />
            <span>{visibleError}</span>
          </div>
        )}

        {/* Project Grid */}
        {isLoading ? (
          <div className="mt-12 flex items-center justify-center py-12 text-zinc-500">
            <Loader2 className="h-5 w-5 animate-spin mr-2" />
            Loading projects...
          </div>
        ) : visibleProjects.length === 0 ? (
          <div className="mt-10 rounded-xl border border-dashed border-zinc-300 bg-white p-12 text-center">
            <Film className="h-8 w-8 text-zinc-400 mx-auto" />
            <h2 className="mt-3 text-base font-semibold text-zinc-900">
              No projects found
            </h2>
            <p className="mt-1 text-sm text-zinc-600">
              Upload your first video to generate AI captions and customize styles.
            </p>
            <Link
              href="/upload"
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition-colors"
            >
              <Plus className="h-4 w-4" />
              Upload Video
            </Link>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {visibleProjects.map((p) => (
              <div
                key={p.id}
                className="group rounded-xl border border-zinc-200 bg-white overflow-hidden flex flex-col justify-between hover:border-zinc-300 transition-colors"
              >
                <div>
                  <Link
                    href={`/projects/${p.id}`}
                    className="block relative aspect-video bg-zinc-900 overflow-hidden"
                  >
                    {p.thumbnailUrl ? (
                      <img
                        src={p.thumbnailUrl}
                        alt={p.title}
                        className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-zinc-500">
                        <Film className="h-8 w-8" />
                      </div>
                    )}
                    <div className="absolute bottom-2 right-2 rounded bg-black/75 px-1.5 py-0.5 text-[11px] font-mono text-white">
                      {formatDuration(p.duration)}
                    </div>
                    {p.aspectRatio && (
                      <div className="absolute top-2 left-2 rounded bg-black/75 px-1.5 py-0.5 text-[11px] font-medium text-white">
                        {p.aspectRatio}
                      </div>
                    )}
                  </Link>

                  <div className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      {renamingId === p.id ? (
                        <div className="flex items-center gap-1.5 w-full">
                          <input
                            type="text"
                            value={renameValue}
                            onChange={(e) => setRenameValue(e.target.value)}
                            className="flex-1 rounded border border-zinc-300 px-2 py-1 text-sm"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={() => handleRename(p.id)}
                            className="rounded bg-indigo-600 px-2 py-1 text-xs font-medium text-white"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => setRenamingId(null)}
                            className="rounded border border-zinc-200 px-2 py-1 text-xs text-zinc-600"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <Link
                          href={`/projects/${p.id}`}
                          className="font-semibold text-zinc-900 hover:text-indigo-600 truncate"
                        >
                          {p.title}
                        </Link>
                      )}
                      {statusBadge(p.status)}
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500">
                      <span>Lang: {(p.detectedLanguage || p.language).toUpperCase()}</span>
                      <span>•</span>
                      <span>{p._count.captionGroups} captions</span>
                      <span>•</span>
                      <span>Updated {new Date(p.updatedAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                </div>

                <div className="px-4 py-2.5 border-t border-zinc-100 bg-zinc-50/70 flex items-center justify-between">
                  <Link
                    href={`/projects/${p.id}`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:text-indigo-700"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open Editor
                  </Link>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      title="Rename project"
                      onClick={() => {
                        setRenamingId(p.id);
                        setRenameValue(p.title);
                      }}
                      className="p-1.5 rounded text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/60 cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Duplicate project"
                      onClick={() => handleDuplicate(p.id)}
                      className="p-1.5 rounded text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/60 cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Delete project"
                      onClick={() => handleDelete(p.id, p.title)}
                      className="p-1.5 rounded text-zinc-500 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
