"use client";

import { useState, useRef, type DragEvent, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import {
  UploadCloud,
  FileVideo,
  X,
  AlertCircle,
  Loader2,
  RotateCcw,
  CheckCircle2,
} from "lucide-react";

const ALLOWED_EXTENSIONS = [".mp4", ".mov", ".webm"];
const ALLOWED_MIME_TYPES = new Set([
  "video/mp4",
  "video/quicktime",
  "video/webm",
]);

const LANGUAGES = [
  { code: "auto", label: "Auto-detect language" },
  { code: "en", label: "English (en)" },
  { code: "es", label: "Spanish (es)" },
  { code: "fr", label: "French (fr)" },
  { code: "de", label: "German (de)" },
  { code: "pt", label: "Portuguese (pt)" },
  { code: "hi", label: "Hindi (hi)" },
  { code: "ta", label: "Tamil (ta)" },
  { code: "ja", label: "Japanese (ja)" },
  { code: "ko", label: "Korean (ko)" },
  { code: "ar", label: "Arabic (ar)" },
  { code: "zh", label: "Chinese (zh)" },
];

export default function UploadPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const xhrRef = useRef<XMLHttpRequest | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [durationSeconds, setDurationSeconds] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [language, setLanguage] = useState("auto");
  const [dragActive, setDragActive] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState<
    "idle" | "initializing" | "uploading" | "verifying" | "done" | "error"
  >("idle");
  const [error, setError] = useState<string | null>(null);

  function validateAndSelectFile(selected: File) {
    setError(null);
    const lowerName = selected.name.toLowerCase();
    const validExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
    const validMime =
      ALLOWED_MIME_TYPES.has(selected.type) || selected.type === "";

    if (!validExt || !validMime) {
      setError("Unsupported format. Please upload an MP4, MOV, or WEBM video.");
      return;
    }

    if (selected.size <= 0) {
      setError("The selected file is empty.");
      return;
    }

    setFile(selected);
    setDurationSeconds(null);
    const durationProbe = document.createElement("video");
    const objectUrl = URL.createObjectURL(selected);
    durationProbe.preload = "metadata";
    durationProbe.onloadedmetadata = () => {
      if (Number.isFinite(durationProbe.duration) && durationProbe.duration > 0) {
        setDurationSeconds(durationProbe.duration);
      }
      URL.revokeObjectURL(objectUrl);
    };
    durationProbe.onerror = () => URL.revokeObjectURL(objectUrl);
    durationProbe.src = objectUrl;
    if (!title) {
      setTitle(selected.name.replace(/\.[^/.]+$/, ""));
    }
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragActive(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) validateAndSelectFile(dropped);
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0];
    if (picked) validateAndSelectFile(picked);
  }

  function cancelUpload() {
    if (xhrRef.current) {
      xhrRef.current.abort();
      xhrRef.current = null;
    }
    setStage("idle");
    setProgress(0);
    setError("Upload cancelled.");
  }

  async function startUpload() {
    if (!file) return;
    setError(null);
    setProgress(0);
    setStage("initializing");

    try {
      const mimeType = file.type || "video/mp4";
      const initRes = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim() || file.name,
          filename: file.name,
          mimeType,
          fileSizeBytes: file.size,
          ...(durationSeconds ? { durationSeconds } : {}),
          language: language === "auto" ? "en" : language,
          autoDetectLanguage: language === "auto",
        }),
      });

      const initData = await initRes.json();
      if (!initRes.ok) {
        throw new Error(initData.error ?? "Failed to initialize upload.");
      }

      const { project, uploadUrl } = initData;
      setStage("uploading");

      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhrRef.current = xhr;

        xhr.upload.addEventListener("progress", (evt) => {
          if (evt.lengthComputable) {
            setProgress(Math.round((evt.loaded / evt.total) * 100));
          }
        });

        xhr.addEventListener("load", () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            resolve();
          } else {
            reject(new Error(`Storage upload failed (HTTP ${xhr.status}).`));
          }
        });

        xhr.addEventListener("error", () => {
          reject(new Error("Network error during upload to Cloudflare R2."));
        });

        xhr.addEventListener("abort", () => {
          reject(new Error("ABORTED"));
        });

        xhr.open("PUT", uploadUrl);
        xhr.setRequestHeader("Content-Type", mimeType);
        xhr.send(file);
      });

      setStage("verifying");
      const completeRes = await fetch(
        `/api/projects/${project.id}/upload-complete`,
        { method: "POST" }
      );
      const completeData = await completeRes.json();
      if (!completeRes.ok) {
        throw new Error(
          completeData.error ?? "Failed to verify upload in object storage."
        );
      }

      setStage("done");
      router.push(`/projects/${project.id}`);
    } catch (err) {
      if (err instanceof Error && err.message === "ABORTED") {
        return;
      }
      setStage("error");
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      xhrRef.current = null;
    }
  }

  return (
    <AppShell>
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
          Upload Video
        </h1>
        <p className="mt-1 text-sm text-zinc-600">
          Supports portrait (9:16), landscape (16:9), square (1:1), and 4:5 videos in MP4,
          MOV, or WEBM.
        </p>

        <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-950">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <p>
            Original video files are automatically deleted from storage 6 hours
            after upload completes. Finish editing and MP4 exports before then;
            your transcript and subtitle exports remain available afterward.
          </p>
        </div>

        <div className="mt-6 rounded-xl border border-zinc-200 bg-white p-6 space-y-6">
          {/* Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`rounded-xl border-2 border-dashed p-10 text-center cursor-pointer transition-colors ${
              dragActive
                ? "border-indigo-600 bg-indigo-50/50"
                : "border-zinc-300 hover:border-zinc-400 bg-zinc-50/50"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".mp4,.mov,.webm,video/mp4,video/quicktime,video/webm"
              onChange={handleFileChange}
              className="hidden"
            />
            <UploadCloud className="h-9 w-9 text-indigo-600 mx-auto" />
            <p className="mt-3 text-sm font-medium text-zinc-900">
              Drag and drop your video here, or click to browse
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              MP4, MOV, or WEBM • Direct encrypted upload to Cloudflare R2
            </p>
          </div>

          {file && (
            <div className="flex items-center justify-between rounded-lg border border-zinc-200 bg-zinc-50 px-4 py-3">
              <div className="flex items-center gap-3 min-w-0">
                <FileVideo className="h-5 w-5 text-indigo-600 shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-zinc-900 truncate">
                    {file.name}
                  </p>
                  <p className="text-xs text-zinc-500">
                    {(file.size / (1024 * 1024)).toFixed(2)} MB
                  </p>
                </div>
              </div>
              {stage === "idle" || stage === "error" ? (
                <button
                  type="button"
                  onClick={() => {
                    setFile(null);
                    setDurationSeconds(null);
                    setError(null);
                  }}
                  className="p-1 text-zinc-400 hover:text-zinc-700 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : null}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">
                Project Title
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                disabled={stage === "uploading" || stage === "verifying"}
                placeholder="My Launch Video"
                className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm text-zinc-900 focus:border-indigo-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-zinc-700 mb-1">
                Spoken Language
              </label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                disabled={stage === "uploading" || stage === "verifying"}
                className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm text-zinc-900 bg-white focus:border-indigo-600 focus:outline-none"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Progress */}
          {(stage === "uploading" || stage === "verifying" || stage === "done") && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-medium text-zinc-700">
                <span>
                  {stage === "uploading" && `Uploading to storage... ${progress}%`}
                  {stage === "verifying" && "Verifying upload & queueing transcription..."}
                  {stage === "done" && "Upload complete! Redirecting to editor..."}
                </span>
                <span>{progress}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-zinc-200 overflow-hidden">
                <div
                  className="h-full bg-indigo-600 transition-all duration-150"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {stage === "done" && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Queued for automatic audio extraction &amp; Deepgram transcription.</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            {stage === "uploading" ? (
              <button
                type="button"
                onClick={cancelUpload}
                className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-100 cursor-pointer"
              >
                Cancel Upload
              </button>
            ) : stage === "error" ? (
              <button
                type="button"
                onClick={startUpload}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                Retry Upload
              </button>
            ) : (
              <button
                type="button"
                disabled={!file || stage !== "idle"}
                onClick={startUpload}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
              >
                {stage !== "idle" && <Loader2 className="h-4 w-4 animate-spin" />}
                Upload &amp; Generate Captions
              </button>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
