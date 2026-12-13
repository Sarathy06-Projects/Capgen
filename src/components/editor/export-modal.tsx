"use client";

import { useState } from "react";
import {
  X,
  Download,
  Film,
  FileText,
  Loader2,
  AlertCircle,
  RotateCcw,
  Ban,
  Cpu,
} from "lucide-react";
import type {
  CaptionGroupData,
  CaptionStyleConfig,
} from "@/lib/caption-engine";
import { renderVideoInBrowser } from "@/lib/browser-render";

interface RenderJobItem {
  id: string;
  status: string;
  resolution: string;
  qualityPreset: string;
  progress: number;
  errorMessage: string | null;
  createdAt: string;
}

interface ExportItem {
  id: string;
  format: string;
  resolution: string | null;
  sizeBytes: number;
  r2Key?: string | null;
  createdAt: string;
}

interface ExportModalProps {
  projectId: string;
  projectTitle: string;
  videoUrl: string | null;
  groups: CaptionGroupData[];
  config: CaptionStyleConfig;
  width: number;
  height: number;
  planTier: "FREE" | "PRO" | "AGENCY";
  renderJobs: RenderJobItem[];
  exports: ExportItem[];
  onClose: () => void;
  onRefreshProject: () => Promise<void>;
}

export function ExportModal({
  projectId,
  projectTitle,
  videoUrl,
  groups,
  config,
  width,
  height,
  planTier,
  renderJobs,
  exports,
  onClose,
  onRefreshProject,
}: ExportModalProps) {
  const [resolution, setResolution] = useState<"720p" | "1080p" | "original">(
    planTier === "FREE" ? "720p" : "1080p"
  );
  const [qualityPreset, setQualityPreset] = useState<"fast" | "balanced" | "high">(
    "balanced"
  );
  const [submitting, setSubmitting] = useState(false);
  const [browserRendering, setBrowserRendering] = useState(false);
  const [browserProgress, setBrowserProgress] = useState(0);
  const [browserStatus, setBrowserStatus] = useState("");
  const [error, setError] = useState<string | null>(null);

  const activeJob = renderJobs.find(
    (j) => j.status === "pending" || j.status === "running"
  );
  const latestFailedJob = !activeJob
    ? renderJobs.find((j) => j.status === "failed")
    : undefined;

  async function handleBrowserRender() {
    if (!videoUrl) {
      setError("Source video URL is unavailable.");
      return;
    }
    setError(null);
    setBrowserRendering(true);
    setBrowserProgress(0);
    setBrowserStatus("Starting browser FFmpeg.wasm...");
    let exportId: string | null = null;
    try {
      const startResponse = await fetch(
        `/api/projects/${projectId}/browser-export`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ resolution }),
        }
      );
      const startData = await startResponse.json();
      if (!startResponse.ok) {
        throw new Error(startData.error ?? "Export is not available on this plan.");
      }
      exportId = startData.exportId;

      const blob = await renderVideoInBrowser({
        videoUrl,
        groups,
        config,
        width,
        height,
        resolution,
        qualityPreset,
        includeWatermark: Boolean(startData.includeWatermark),
        onProgress: setBrowserProgress,
        onStatus: setBrowserStatus,
      });
      const completeResponse = await fetch(
        `/api/projects/${projectId}/browser-export`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ exportId, sizeBytes: blob.size }),
        }
      );
      const completeData = await completeResponse.json();
      if (!completeResponse.ok) {
        throw new Error(completeData.error ?? "Could not save the export record.");
      }
      exportId = null;

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const safeName = projectTitle.replace(/[^a-zA-Z0-9_-]/g, "_");
      a.href = url;
      a.download = `${safeName}_${resolution}_captioned.mp4`;
      a.click();
      URL.revokeObjectURL(url);
      await onRefreshProject();
      setBrowserStatus("Downloaded captioned MP4.");
    } catch (err) {
      if (exportId) {
        await fetch(`/api/projects/${projectId}/browser-export`, {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ exportId }),
        }).catch(() => {});
      }
      setError(
        err instanceof Error ? err.message : "Browser FFmpeg rendering failed."
      );
    } finally {
      setBrowserRendering(false);
    }
  }

  async function handleStartVideoExport() {
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/export`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          format: "MP4",
          resolution,
          qualityPreset,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to queue video render.");
      }
      await onRefreshProject();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubtitleExport(format: "SRT" | "VTT" | "ASS") {
    setError(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/export`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ format }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Subtitle export failed.");
      }
      const blob = new Blob([data.content], { type: data.mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = data.filename;
      a.click();
      URL.revokeObjectURL(url);
      await onRefreshProject();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Subtitle export failed.");
    }
  }

  async function handleDownloadMp4(exportId: string) {
    const res = await fetch(`/api/exports/${exportId}/download`);
    const data = await res.json();
    if (res.ok && data.downloadUrl) {
      window.open(data.downloadUrl, "_blank", "noopener,noreferrer");
    }
  }

  async function handleCancelRender(jobId: string) {
    await fetch(`/api/projects/${projectId}/jobs/${jobId}/cancel`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobType: "render" }),
    });
    await onRefreshProject();
  }

  async function handleRetryRender(jobId: string) {
    await fetch(`/api/projects/${projectId}/jobs/${jobId}/retry`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobType: "render" }),
    });
    await onRefreshProject();
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
      <div className="w-full max-w-xl rounded-xl border border-zinc-200 bg-white shadow-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-zinc-900">
              Export {projectTitle}
            </h2>
            <p className="text-xs text-zinc-500">
              Render burned-in MP4 via FFmpeg/libass or download subtitle tracks.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={browserRendering}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-800 hover:bg-zinc-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Video Export Settings */}
          <div className="rounded-lg border border-zinc-200 p-4 space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-zinc-900">
              <Film className="h-4 w-4 text-indigo-600" />
              MP4 Video Render (H.264 + AAC)
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Resolution
                </label>
                <select
                  value={resolution}
                  aria-label="Export resolution"
                  onChange={(e) =>
                    setResolution(e.target.value as "720p" | "1080p" | "original")
                  }
                  className="w-full rounded-lg border border-zinc-200 px-2.5 py-1.5 text-sm bg-white"
                >
                  <option value="720p">720p (HD)</option>
                  <option value="1080p" disabled={planTier === "FREE"}>1080p (Full HD)</option>
                  <option value="original" disabled={planTier === "FREE"}>Original Resolution</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 mb-1">
                  Encoding Speed / Quality
                </label>
                <select
                  value={qualityPreset}
                  onChange={(e) =>
                    setQualityPreset(
                      e.target.value as "fast" | "balanced" | "high"
                    )
                  }
                  className="w-full rounded-lg border border-zinc-200 px-2.5 py-1.5 text-sm bg-white"
                >
                  <option value="fast">Faster (CRF 23)</option>
                  <option value="balanced">Balanced (CRF 20)</option>
                  <option value="high">High Quality (CRF 17)</option>
                </select>
              </div>
            </div>

            {browserRendering && (
              <div className="rounded-lg bg-emerald-50/70 border border-emerald-200 p-3 space-y-2">
                <div className="flex items-center justify-between text-xs font-medium text-emerald-900">
                  <span className="inline-flex items-center gap-1.5">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    {browserStatus || "Rendering in browser..."} ({browserProgress}%)
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-emerald-200 overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 transition-all duration-200"
                    style={{ width: `${browserProgress}%` }}
                  />
                </div>
              </div>
            )}

            {activeJob ? (
              <div className="rounded-lg bg-indigo-50/70 border border-indigo-200 p-3 space-y-2">
                <div className="flex items-center justify-between text-xs font-medium text-indigo-900">
                  <span className="inline-flex items-center gap-1.5">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    {activeJob.status === "pending"
                      ? "Queued for FFmpeg worker..."
                      : `Rendering ${activeJob.resolution} MP4... ${activeJob.progress}%`}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCancelRender(activeJob.id)}
                    className="inline-flex items-center gap-1 text-red-600 hover:underline cursor-pointer"
                  >
                    <Ban className="h-3 w-3" />
                    Cancel
                  </button>
                </div>
                <div className="h-2 w-full rounded-full bg-indigo-200 overflow-hidden">
                  <div
                    className="h-full bg-indigo-600 transition-all duration-300"
                    style={{ width: `${activeJob.progress}%` }}
                  />
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                {latestFailedJob && (
                  <button
                    type="button"
                    onClick={() => handleRetryRender(latestFailedJob.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-100 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Retry Failed Render
                  </button>
                )}
                <div className="ml-auto flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={browserRendering || !videoUrl}
                    onClick={handleBrowserRender}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                  >
                    {browserRendering ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Cpu className="h-3.5 w-3.5" />
                    )}
                    Render in Browser (Instant)
                  </button>
                  <button
                    type="button"
                    disabled={submitting || browserRendering}
                    onClick={handleStartVideoExport}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-800 hover:bg-zinc-100 disabled:opacity-50 cursor-pointer"
                  >
                    {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Queue Cloud Worker
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Subtitle-only Exports */}
          <div className="rounded-lg border border-zinc-200 p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-zinc-900 mb-3">
              <FileText className="h-4 w-4 text-zinc-600" />
              Subtitle Files (Instant Download)
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {(["SRT", "VTT", "ASS"] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => handleSubtitleExport(fmt)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-medium text-zinc-800 hover:bg-zinc-100 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  {fmt}
                </button>
              ))}
            </div>
          </div>

          {/* Export History */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 mb-2">
              Export History
            </h3>
            {exports.length === 0 ? (
              <p className="text-xs text-zinc-500">No exports yet.</p>
            ) : (
              <div className="divide-y divide-zinc-100 rounded-lg border border-zinc-200">
                {exports
                  .filter((e) => e.format === "MP4" && e.sizeBytes > 0)
                  .map((exp) => (
                    <div
                      key={exp.id}
                      className="px-3 py-2.5 flex items-center justify-between text-xs"
                    >
                      <div>
                        <span className="font-medium text-zinc-900">
                          {exp.format} ({exp.resolution ?? "HD"})
                        </span>
                        <span className="ml-2 text-zinc-500">
                          {(exp.sizeBytes / (1024 * 1024)).toFixed(1)} MB
                        </span>
                        <span className="ml-2 text-zinc-400">
                          {new Date(exp.createdAt).toLocaleString()}
                        </span>
                      </div>
                      {exp.r2Key ? (
                        <button
                          type="button"
                          onClick={() => handleDownloadMp4(exp.id)}
                          className="inline-flex items-center gap-1 rounded bg-zinc-900 px-2.5 py-1 font-medium text-white hover:bg-zinc-800 cursor-pointer"
                        >
                          <Download className="h-3 w-3" />
                          Download
                        </button>
                      ) : (
                        <span className="text-zinc-500">Saved to device</span>
                      )}
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
