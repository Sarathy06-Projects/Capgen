"use client";

import { useEffect, useState, useRef, useCallback, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  ArrowLeft,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Download,
  Loader2,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  Ban,
  Eye,
  MessageSquareText,
  Palette,
} from "lucide-react";
import {
  getDefaultCaptionConfig,
  type CaptionGroupData,
  type CaptionStyleConfig,
} from "@/lib/caption-engine";
import { CaptionOverlay } from "@/components/editor/caption-overlay";
import { StyleSidebar } from "@/components/editor/style-sidebar";
import { TranscriptSidebar } from "@/components/editor/transcript-sidebar";
import { Timeline } from "@/components/editor/timeline";
import { ExportModal } from "@/components/editor/export-modal";

interface ProjectDetail {
  id: string;
  title: string;
  status: string;
  language: string;
  detectedLanguage: string | null;
  duration: number | null;
  width: number | null;
  height: number | null;
  aspectRatio: string | null;
  hasAudio: boolean;
  errorMessage: string | null;
  videoUrl: string | null;
  sourceVideoExpiresAt: string | null;
  captionConfiguration: { configJson: CaptionStyleConfig } | null;
  captionGroups: Array<{
    id: string;
    groupIndex: number;
    text: string;
    start: number;
    end: number;
    speaker: number | null;
    wordsJson: CaptionGroupData["words"];
  }>;
  transcriptionJobs: Array<{
    id: string;
    status: string;
    stage: string;
    errorMessage: string | null;
  }>;
  renderJobs: Array<{
    id: string;
    status: string;
    resolution: string;
    qualityPreset: string;
    progress: number;
    errorMessage: string | null;
    createdAt: string;
  }>;
  exports: Array<{
    id: string;
    format: string;
    resolution: string | null;
    sizeBytes: number;
    r2Key?: string | null;
    createdAt: string;
  }>;
}

export default function ProjectEditorPage({
  params,
}: {
  params: Promise<{ projectId: string }>;
}) {
  const { projectId } = use(params);
  const { data: session, status: authStatus } = useSession();
  const router = useRouter();

  const videoRef = useRef<HTMLVideoElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasLoadedRef = useRef(false);

  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [title, setTitle] = useState("");
  const [config, setConfig] = useState<CaptionStyleConfig>(
    getDefaultCaptionConfig()
  );
  const [groups, setGroups] = useState<CaptionGroupData[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [playing, setPlaying] = useState(false);
  const [videoSrc, setVideoSrc] = useState<string | null>(null);
  const [videoBuffering, setVideoBuffering] = useState(true);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [detectedDims, setDetectedDims] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [stageHeight, setStageHeight] = useState(480);
  const [selectedGroupIndex, setSelectedGroupIndex] = useState<number | null>(
    null
  );

  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">(
    "idle"
  );
  const [regrouping, setRegrouping] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [mobilePanel, setMobilePanel] = useState<"preview" | "transcript" | "styles">("preview");

  useEffect(() => {
    if (authStatus === "unauthenticated") {
      router.replace("/login");
    }
  }, [authStatus, router]);

  const fetchProject = useCallback(async () => {
    try {
      const res = await fetch(`/api/projects/${projectId}`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? "Failed to load project");
      }
      const data = await res.json();
      const p: ProjectDetail = data.project;
      setProject(p);
      setVideoSrc((prev) => prev ?? p.videoUrl);

      if (!hasLoadedRef.current) {
        setTitle(p.title);
        if (p.captionConfiguration?.configJson) {
          setConfig(p.captionConfiguration.configJson);
        }
        hasLoadedRef.current = true;
      }

      // Always refresh caption groups if we were waiting on transcription
      setGroups(
        (p.captionGroups ?? []).map((g) => ({
          id: g.id,
          groupIndex: g.groupIndex,
          text: g.text,
          start: g.start,
          end: g.end,
          speaker: g.speaker,
          words: Array.isArray(g.wordsJson) ? g.wordsJson : [],
        }))
      );
      if (p.duration) setDuration(p.duration);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "Unable to load project."
      );
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    if (authStatus === "authenticated") {
      queueMicrotask(() => void fetchProject());
    }
  }, [authStatus, fetchProject]);

  useEffect(() => {
    if (!project?.sourceVideoExpiresAt) return;
    const delay = Math.max(
      0,
      new Date(project.sourceVideoExpiresAt).getTime() - Date.now()
    );
    const timer = window.setTimeout(() => {
      setVideoSrc(null);
      setPlaying(false);
      setProject((current) =>
        current ? { ...current, videoUrl: null } : current
      );
    }, delay);
    return () => window.clearTimeout(timer);
  }, [project?.sourceVideoExpiresAt]);

  // Poll while transcription or rendering is active
  useEffect(() => {
    if (!project) return;
    const isProcessing = [
      "uploaded",
      "extracting_audio",
      "transcribing",
      "generating_captions",
      "rendering",
    ].includes(project.status);

    const hasActiveRender = project.renderJobs.some(
      (j) => j.status === "pending" || j.status === "running"
    );

    if (!isProcessing && !hasActiveRender) return;

    const timer = setInterval(fetchProject, 2500);
    return () => clearInterval(timer);
  }, [project, fetchProject]);

  // Measure video stage height for proportional caption scaling
  useEffect(() => {
    if (!stageRef.current) return;
    const obs = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setStageHeight(entry.contentRect.height);
      }
    });
    obs.observe(stageRef.current);
    return () => obs.disconnect();
  }, [loading]);

  // 60fps playback time sync
  useEffect(() => {
    let rafId = 0;
    const tick = () => {
      if (videoRef.current) {
        setCurrentTime(videoRef.current.currentTime);
      }
      if (playing) {
        rafId = requestAnimationFrame(tick);
      }
    };
    if (playing) {
      rafId = requestAnimationFrame(tick);
    }
    return () => cancelAnimationFrame(rafId);
  }, [playing]);

  const scheduleAutosave = useCallback(
    (nextTitle: string, nextConfig: CaptionStyleConfig, nextGroups: CaptionGroupData[]) => {
      if (!hasLoadedRef.current) return;
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      setSaveState("saving");

      saveTimerRef.current = setTimeout(async () => {
        try {
          const res = await fetch(`/api/projects/${projectId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              title: nextTitle,
              activePresetId: nextConfig.presetId,
              configJson: nextConfig,
              captionGroups: nextGroups,
            }),
          });
          if (!res.ok) throw new Error("Save failed");
          setSaveState("saved");
        } catch {
          setSaveState("error");
        }
      }, 750);
    },
    [projectId]
  );

  function handleTitleChange(val: string) {
    setTitle(val);
    scheduleAutosave(val, config, groups);
  }

  function handleConfigChange(next: CaptionStyleConfig) {
    setConfig(next);
    const selectedPreset = next.presetId !== config.presetId;
    const groupingChanged =
      JSON.stringify(next.grouping) !== JSON.stringify(config.grouping);

    if (selectedPreset && groupingChanged) {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      setSaveState("saving");
      void handleRegroup(next.grouping).then((regroupedGroups) => {
        if (regroupedGroups) {
          scheduleAutosave(title, next, regroupedGroups);
        } else {
          scheduleAutosave(title, next, groups);
        }
      }).catch(() => {
        scheduleAutosave(title, next, groups);
      });
      return;
    }

    scheduleAutosave(title, next, groups);
  }

  function handleGroupsChange(next: CaptionGroupData[]) {
    setGroups(next);
    scheduleAutosave(title, config, next);
  }

  async function handleRegroup(
    grouping: CaptionStyleConfig["grouping"],
    resetToOriginal = false
  ): Promise<CaptionGroupData[] | null> {
    setRegrouping(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/regroup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...grouping,
          resetToOriginalTranscript: resetToOriginal,
        }),
      });
      const data = await res.json();
      if (res.ok && data.captionGroups) {
        const mapped: CaptionGroupData[] = data.captionGroups.map(
          (g: {
            id: string;
            groupIndex: number;
            text: string;
            start: number;
            end: number;
            speaker: number | null;
            wordsJson: CaptionGroupData["words"];
          }) => ({
            id: g.id,
            groupIndex: g.groupIndex,
            text: g.text,
            start: g.start,
            end: g.end,
            speaker: g.speaker,
            words: Array.isArray(g.wordsJson) ? g.wordsJson : [],
          })
        );
        setGroups(mapped);
        setSaveState("saved");
        return mapped;
      }
      return null;
    } finally {
      setRegrouping(false);
    }
  }

  function seekTo(time: number) {
    if (!videoRef.current) return;
    videoRef.current.currentTime = time;
    setCurrentTime(time);
  }

  async function togglePlay() {
    if (!videoRef.current) return;
    if (videoRef.current.paused) {
      try {
        await videoRef.current.play();
      } catch {
        setPlaying(false);
      }
    } else {
      videoRef.current.pause();
    }
  }

  async function handleRetryTranscription(jobId: string) {
    await fetch(`/api/projects/${projectId}/jobs/${jobId}/retry`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobType: "transcription" }),
    });
    await fetchProject();
  }

  async function handleCancelTranscription(jobId: string) {
    await fetch(`/api/projects/${projectId}/jobs/${jobId}/cancel`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jobType: "transcription" }),
    });
    await fetchProject();
  }

  const activeCaptionGroup =
    groups.find((g) => currentTime >= g.start && currentTime <= g.end) ?? null;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-50 text-zinc-600">
        <Loader2 className="h-5 w-5 animate-spin mr-2" />
        Loading editor...
      </div>
    );
  }

  if (loadError || !project) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-zinc-50 p-6">
        <AlertCircle className="h-8 w-8 text-red-500 mb-3" />
        <p className="text-sm font-medium text-zinc-900">
          {loadError ?? "Project not found"}
        </p>
        <Link
          href="/dashboard"
          className="mt-4 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-medium text-white"
        >
          Back to Dashboard
        </Link>
      </div>
    );
  }

  const latestTxJob = project.transcriptionJobs[0];
  const isTranscribing =
    latestTxJob &&
    (latestTxJob.status === "pending" || latestTxJob.status === "running");

  const aspectClass =
    project.aspectRatio === "9:16"
      ? "aspect-[9/16] h-full w-auto max-h-[min(48vh,540px)] lg:max-h-[540px]"
      : project.aspectRatio === "1:1"
        ? "aspect-square h-full w-auto max-h-[min(48vh,500px)] lg:max-h-[500px]"
        : project.aspectRatio === "4:5"
          ? "aspect-[4/5] h-full w-auto max-h-[min(48vh,520px)] lg:max-h-[520px]"
          : "aspect-video h-full w-auto max-w-3xl";
  const sourceVideoExpired = Boolean(
    project.sourceVideoExpiresAt &&
      new Date(project.sourceVideoExpiresAt).getTime() <= Date.now()
  );
  const sourceExpiryLabel = project.sourceVideoExpiresAt
    ? new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(project.sourceVideoExpiresAt))
    : null;

  return (
    <div className="h-dvh min-h-[100svh] flex flex-col bg-zinc-100 text-zinc-900 overflow-hidden">
      {/* Top Studio Bar */}
      <header className="h-13 shrink-0 border-b border-zinc-200 bg-white px-2 sm:px-4 flex items-center justify-between gap-2 sm:gap-4">
        <div className="flex items-center gap-1.5 sm:gap-3 min-w-0 flex-1">
          <Link
            href="/dashboard"
            aria-label="Back to dashboard"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-zinc-200 px-2 py-2 sm:px-2.5 sm:py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Dashboard</span>
          </Link>

          <input
            type="text"
            value={title}
            onChange={(e) => handleTitleChange(e.target.value)}
            aria-label="Project title"
            className="min-w-0 w-full sm:max-w-[260px] text-sm font-semibold text-zinc-900 bg-transparent border border-transparent hover:border-zinc-200 focus:border-indigo-600 focus:bg-white rounded px-2 py-2 sm:py-1 focus:outline-none truncate"
          />

          <span className="hidden sm:inline-flex items-center gap-1 text-xs text-zinc-500">
            {saveState === "saving" && (
              <>
                <Loader2 className="h-3 w-3 animate-spin" />
                Saving...
              </>
            )}
            {saveState === "saved" && (
              <>
                <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                Saved
              </>
            )}
            {saveState === "error" && (
              <>
                <AlertCircle className="h-3 w-3 text-red-600" />
                Failed to save
              </>
            )}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {project.aspectRatio && (
            <span className="hidden md:inline rounded bg-zinc-100 px-2 py-1 text-xs font-mono text-zinc-600">
              {project.aspectRatio}
            </span>
          )}
          <button
            type="button"
            onClick={() => setShowExport(true)}
            aria-label="Export video"
            className="inline-flex min-h-10 sm:min-h-8 items-center gap-1.5 rounded-lg bg-indigo-600 px-2.5 sm:px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Export</span>
          </button>
        </div>
      </header>

      {/* Processing / Error Banner */}
      {isTranscribing && latestTxJob && (
        <div className="shrink-0 bg-indigo-50 border-b border-indigo-200 px-4 py-2 flex items-center justify-between text-xs text-indigo-900">
          <div className="flex items-center gap-2">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" />
            <span>
              Worker processing: <strong className="capitalize">{latestTxJob.stage.replace(/_/g, " ")}</strong> — captions will appear automatically when ready.
            </span>
          </div>
          <button
            type="button"
            onClick={() => handleCancelTranscription(latestTxJob.id)}
            className="inline-flex items-center gap-1 text-red-600 hover:underline cursor-pointer"
          >
            <Ban className="h-3 w-3" />
            Cancel
          </button>
        </div>
      )}

      {project.status === "failed" && latestTxJob && (
        <div className="shrink-0 bg-red-50 border-b border-red-200 px-4 py-2 flex items-center justify-between text-xs text-red-800">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 text-red-600" />
            <span>
              Processing failed: {project.errorMessage || latestTxJob.errorMessage || "Unknown error"}
            </span>
          </div>
          <button
            type="button"
            onClick={() => handleRetryTranscription(latestTxJob.id)}
            className="inline-flex items-center gap-1 rounded bg-red-600 px-2.5 py-1 text-white hover:bg-red-700 cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            Retry
          </button>
        </div>
      )}

      {project.sourceVideoExpiresAt && (
        <div className={`shrink-0 border-b px-4 py-2 text-xs ${sourceVideoExpired ? "border-amber-200 bg-amber-50 text-amber-900" : "border-indigo-100 bg-indigo-50 text-indigo-900"}`}>
          {sourceVideoExpired
            ? "The original video was removed from storage after 6 hours. Your transcript and subtitle exports remain available."
            : `Original video is automatically deleted from storage at ${sourceExpiryLabel}. Finish video editing and MP4 exports before then.`}
        </div>
      )}

      {/* Mobile editor navigation */}
      <nav className="grid grid-cols-3 gap-1 border-b border-zinc-200 bg-white p-1.5 lg:hidden" aria-label="Editor panels">
        {([
          { id: "preview", label: "Preview", icon: Eye },
          { id: "transcript", label: "Captions", icon: MessageSquareText },
          { id: "styles", label: "Style", icon: Palette },
        ] as const).map((item) => {
          const Icon = item.icon;
          const active = mobilePanel === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-pressed={active}
              onClick={() => setMobilePanel(item.id)}
              className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-2 text-xs font-semibold transition-colors ${active ? "bg-indigo-50 text-indigo-700" : "text-zinc-600 hover:bg-zinc-50"}`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
              {item.id === "transcript" && <span className="text-[10px] opacity-70">{groups.length}</span>}
            </button>
          );
        })}
      </nav>

      {/* Three-pane desktop editor, focused panels on mobile */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden">
        <div className={`${mobilePanel === "styles" ? "flex flex-1" : "hidden"} min-h-0 overflow-hidden lg:flex lg:flex-none lg:w-80`}>
        <StyleSidebar
          config={config}
          userPlanTier={session?.user?.planTier ?? "FREE"}
          regrouping={regrouping}
          onChangeConfig={handleConfigChange}
          onRegroup={async (g) => {
            await handleRegroup(g, false);
          }}
        />
        </div>

        {/* Center Video Preview */}
        <section className={`${mobilePanel === "preview" ? "flex" : "hidden"} flex-1 flex-col items-center justify-center p-2 sm:p-4 bg-zinc-100 min-w-0 min-h-0 overflow-hidden lg:flex`}>
          <div
            ref={stageRef}
            className={`relative max-w-full max-h-full bg-black rounded-lg overflow-hidden shadow-md flex items-center justify-center ${aspectClass}`}
          >
            {videoSrc ? (
              <>
                <video
                  ref={videoRef}
                  src={videoSrc}
                  preload="auto"
                  playsInline
                  onLoadStart={() => {
                    setVideoBuffering(true);
                    setVideoError(null);
                  }}
                  onLoadedMetadata={(e) => {
                    setDuration(
                      e.currentTarget.duration || project.duration || 0
                    );
                    if (
                      e.currentTarget.videoWidth > 0 &&
                      e.currentTarget.videoHeight > 0
                    ) {
                      setDetectedDims({
                        width: e.currentTarget.videoWidth,
                        height: e.currentTarget.videoHeight,
                      });
                    }
                  }}
                  onCanPlay={() => setVideoBuffering(false)}
                  onWaiting={() => setVideoBuffering(true)}
                  onStalled={() => setVideoBuffering(true)}
                  onPlaying={() => {
                    setVideoBuffering(false);
                    setPlaying(true);
                  }}
                  onPlay={() => setPlaying(true)}
                  onPause={() => setPlaying(false)}
                  onTimeUpdate={(e) =>
                    setCurrentTime(e.currentTarget.currentTime)
                  }
                  onEnded={() => setPlaying(false)}
                  onError={() => {
                    setVideoBuffering(false);
                    setPlaying(false);
                    setVideoError(
                      "Video stream could not be loaded. Click reload to fetch a fresh signed URL."
                    );
                  }}
                  onClick={togglePlay}
                  className="w-full h-full object-contain cursor-pointer"
                />

                {videoBuffering && !videoError && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/40 text-white text-xs gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Buffering video...</span>
                  </div>
                )}

                {videoError && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/75 text-white p-4 text-center gap-3">
                    <p className="text-xs text-zinc-200 max-w-xs">
                      {videoError}
                    </p>
                    <button
                      type="button"
                      onClick={async () => {
                        setVideoError(null);
                        setVideoBuffering(true);
                        const res = await fetch(`/api/projects/${projectId}`);
                        if (res.ok) {
                          const d = await res.json();
                          setVideoSrc(d.project?.videoUrl ?? null);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reload Video
                    </button>
                  </div>
                )}
              </>
            ) : (
              <div className="text-xs text-zinc-400 p-8 text-center">
                {sourceVideoExpired
                  ? "The original video expired and was removed from storage. Your transcript is still available."
                  : "Video preview unavailable (check object storage configuration)."}
              </div>
            )}

            <CaptionOverlay
              group={activeCaptionGroup}
              config={config}
              currentTime={currentTime}
              containerHeight={stageHeight}
            />
          </div>

          {/* Playback Controls */}
          <div className="mt-2 sm:mt-3 w-full max-w-2xl rounded-xl border border-zinc-200 bg-white px-2 sm:px-4 py-2 flex items-center justify-between gap-1 sm:gap-4">
            <div className="flex items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={togglePlay}
                className="inline-flex h-10 w-10 sm:h-8 sm:w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 cursor-pointer"
              >
                {playing ? (
                  <Pause className="h-4 w-4" />
                ) : (
                  <Play className="h-4 w-4 ml-0.5" />
                )}
              </button>

              <span className="whitespace-nowrap text-[10px] sm:text-xs font-mono text-zinc-700">
                {currentTime.toFixed(2)}s / {(duration || 0).toFixed(2)}s
              </span>
            </div>

            <div className="flex items-center gap-1 sm:gap-3">
              <button
                type="button"
                onClick={() => {
                  const nextMuted = !muted;
                  setMuted(nextMuted);
                  if (videoRef.current) videoRef.current.muted = nextMuted;
                }}
                aria-label={muted ? "Unmute video" : "Mute video"}
                className="min-h-10 min-w-9 sm:min-h-0 sm:min-w-0 p-1.5 rounded text-zinc-600 hover:bg-zinc-100 cursor-pointer"
              >
                {muted ? (
                  <VolumeX className="h-4 w-4" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setVolume(v);
                  setMuted(v === 0);
                  if (videoRef.current) {
                    videoRef.current.volume = v;
                    videoRef.current.muted = v === 0;
                  }
                }}
                className="hidden sm:block w-20 accent-indigo-600"
              />

              <select
                value={playbackRate}
                onChange={(e) => {
                  const rate = Number(e.target.value);
                  setPlaybackRate(rate);
                  if (videoRef.current) videoRef.current.playbackRate = rate;
                }}
                aria-label="Playback speed"
                className="min-h-9 rounded border border-zinc-200 px-1.5 py-1 text-xs bg-white"
              >
                {[0.75, 1, 1.25, 1.5, 2].map((r) => (
                  <option key={r} value={r}>
                    {r}x
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        <div className={`${mobilePanel === "transcript" ? "flex flex-1" : "hidden"} min-h-0 overflow-hidden lg:flex lg:flex-none lg:w-[22rem]`}>
        <TranscriptSidebar
          groups={groups}
          currentTime={currentTime}
          selectedGroupIndex={selectedGroupIndex}
          onSeek={seekTo}
          onSelectGroup={setSelectedGroupIndex}
          onUpdateGroups={handleGroupsChange}
          onResetToOriginal={async () => {
            await handleRegroup(config.grouping, true);
          }}
        />
        </div>
      </div>

      {/* Bottom Timeline */}
      <Timeline
        duration={duration || project.duration || 10}
        currentTime={currentTime}
        groups={groups}
        selectedGroupIndex={selectedGroupIndex}
        onSeek={seekTo}
        onSelectGroup={setSelectedGroupIndex}
      />

      {showExport && (
        <ExportModal
          projectId={project.id}
          projectTitle={title}
          videoUrl={project.videoUrl}
          groups={groups}
          config={config}
          width={project.width ?? detectedDims?.width ?? 1080}
          height={project.height ?? detectedDims?.height ?? 1920}
          planTier={session?.user?.planTier ?? "FREE"}
          renderJobs={project.renderJobs}
          exports={project.exports}
          onClose={() => setShowExport(false)}
          onRefreshProject={fetchProject}
        />
      )}
    </div>
  );
}
