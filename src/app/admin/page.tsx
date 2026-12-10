"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { AppShell } from "@/components/app-shell";
import { Loader2, RotateCcw, AlertCircle, ShieldCheck } from "lucide-react";

interface AdminOverview {
  metrics: {
    totalUsers: number;
    activeSubscriptions: number;
    totalProjects: number;
    totalRenderedVideos: number;
    totalProcessingMinutes: number;
    totalStorageBytes: number;
    queuedJobs: number;
    failedJobsCount: number;
  };
  failedTranscriptionJobs: Array<{
    id: string;
    stage: string;
    errorMessage: string | null;
    updatedAt: string;
    project: { title: string };
    user: { email: string };
  }>;
  failedRenderJobs: Array<{
    id: string;
    resolution: string;
    errorMessage: string | null;
    updatedAt: string;
    project: { title: string };
    user: { email: string };
  }>;
  recentUsers: Array<{
    id: string;
    name: string | null;
    email: string;
    role: string;
    createdAt: string;
    subscription: { planTier: string; status: string } | null;
    _count: { projects: number };
  }>;
}

export default function AdminPage() {
  const { data: session, status: authStatus } = useSession();
  const router = useRouter();
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authStatus === "unauthenticated") router.replace("/login");
    if (authStatus === "authenticated" && session?.user?.role !== "ADMIN") {
      router.replace("/dashboard");
    }
  }, [authStatus, session, router]);

  const fetchOverview = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/overview");
      if (!res.ok) throw new Error("Forbidden or failed to load admin overview");
      setData(await res.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load admin");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authStatus === "authenticated" && session?.user?.role === "ADMIN") {
      fetchOverview();
    }
  }, [authStatus, session, fetchOverview]);

  async function handleRetry(jobId: string, jobType: "transcription" | "render") {
    await fetch(`/api/admin/jobs/${jobId}/retry`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobType }),
    });
    fetchOverview();
  }

  return (
    <AppShell>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-6 w-6 text-indigo-600" />
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
            Admin Operations
          </h1>
        </div>

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <AlertCircle className="h-4 w-4" />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="py-16 flex items-center justify-center text-zinc-500">
            <Loader2 className="h-5 w-5 animate-spin mr-2" />
            Loading metrics...
          </div>
        ) : data ? (
          <div className="mt-6 space-y-8">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                { label: "Total Users", value: data.metrics.totalUsers },
                {
                  label: "Paid Subscriptions",
                  value: data.metrics.activeSubscriptions,
                },
                { label: "Total Projects", value: data.metrics.totalProjects },
                {
                  label: "Rendered Videos",
                  value: data.metrics.totalRenderedVideos,
                },
                {
                  label: "Processing Minutes",
                  value: data.metrics.totalProcessingMinutes,
                },
                {
                  label: "Storage Used (MB)",
                  value: (
                    data.metrics.totalStorageBytes /
                    (1024 * 1024)
                  ).toFixed(1),
                },
                { label: "Queued Jobs", value: data.metrics.queuedJobs },
                { label: "Failed Jobs", value: data.metrics.failedJobsCount },
              ].map((m) => (
                <div
                  key={m.label}
                  className="rounded-xl border border-zinc-200 bg-white p-4"
                >
                  <div className="text-xs text-zinc-500">{m.label}</div>
                  <div className="mt-1 text-2xl font-semibold text-zinc-900">
                    {m.value}
                  </div>
                </div>
              ))}
            </div>

            {/* Failed Jobs Inspector */}
            <div className="rounded-xl border border-zinc-200 bg-white p-5">
              <h2 className="text-sm font-semibold text-zinc-900 mb-3">
                Failed Jobs Queue
              </h2>
              {data.failedTranscriptionJobs.length === 0 &&
              data.failedRenderJobs.length === 0 ? (
                <p className="text-xs text-zinc-500">No failed jobs.</p>
              ) : (
                <div className="divide-y divide-zinc-100">
                  {data.failedTranscriptionJobs.map((j) => (
                    <div
                      key={j.id}
                      className="py-3 flex items-center justify-between gap-4 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-zinc-900">
                          [Transcription] {j.project.title}
                        </span>
                        <span className="ml-2 text-zinc-500">{j.user.email}</span>
                        <p className="mt-0.5 text-red-600">{j.errorMessage}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRetry(j.id, "transcription")}
                        className="inline-flex items-center gap-1 rounded bg-zinc-900 px-2.5 py-1 text-white hover:bg-zinc-800 cursor-pointer shrink-0"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Retry
                      </button>
                    </div>
                  ))}
                  {data.failedRenderJobs.map((j) => (
                    <div
                      key={j.id}
                      className="py-3 flex items-center justify-between gap-4 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-zinc-900">
                          [Render {j.resolution}] {j.project.title}
                        </span>
                        <span className="ml-2 text-zinc-500">{j.user.email}</span>
                        <p className="mt-0.5 text-red-600">{j.errorMessage}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRetry(j.id, "render")}
                        className="inline-flex items-center gap-1 rounded bg-zinc-900 px-2.5 py-1 text-white hover:bg-zinc-800 cursor-pointer shrink-0"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Retry
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Users Table */}
            <div className="rounded-xl border border-zinc-200 bg-white p-5 overflow-x-auto">
              <h2 className="text-sm font-semibold text-zinc-900 mb-3">
                Recent Users
              </h2>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-zinc-200 text-zinc-500">
                  <tr>
                    <th className="py-2 pr-4">Email</th>
                    <th className="py-2 pr-4">Role</th>
                    <th className="py-2 pr-4">Plan</th>
                    <th className="py-2 pr-4">Projects</th>
                    <th className="py-2">Joined</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {data.recentUsers.map((u) => (
                    <tr key={u.id}>
                      <td className="py-2.5 pr-4 font-medium text-zinc-900">
                        {u.email}
                      </td>
                      <td className="py-2.5 pr-4">{u.role}</td>
                      <td className="py-2.5 pr-4">
                        {u.subscription?.planTier ?? "FREE"}
                      </td>
                      <td className="py-2.5 pr-4">{u._count.projects}</td>
                      <td className="py-2.5 text-zinc-500">
                        {new Date(u.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
      </div>
    </AppShell>
  );
}
