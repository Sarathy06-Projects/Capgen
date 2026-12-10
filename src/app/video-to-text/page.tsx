import type { Metadata } from "next";
import { buildSeoMetadata } from "@/lib/seo";
import { SeoLandingTemplate } from "@/components/seo/landing-template";

export const metadata: Metadata = buildSeoMetadata({
  title: "Video to Text – AI Video Transcription Online",
  description:
    "Convert video speech to accurate, punctuated text with word-level timestamps and speaker labels. Edit transcripts online and export SRT, VTT, or ASS.",
  path: "/video-to-text",
});

export default function VideoToTextPage() {
  return (
    <SeoLandingTemplate
      path="/video-to-text"
      badge="Word-Level Speech-to-Text"
      h1="Video to Text Converter with Speaker Labels & Timestamps"
      intro="Automatically transcribe spoken audio from MP4, MOV, and WebM videos into structured, punctuated text. Review word-level timestamps, edit dialogue inline, and export timed subtitle tracks."
      schemaName="CapGen Video to Text Converter"
      schemaDescription="Online AI video transcription tool powered by Deepgram Nova-2 with word-level timestamps, punctuation, and speaker diarization."
      workflowTitle="How Video-to-Text Transcription Works"
      workflowSteps={[
        {
          title: "Upload Your Video File",
          detail:
            "Upload MP4, MOV, or WebM videos directly to encrypted object storage without routing large media through serverless memory.",
        },
        {
          title: "Deepgram Nova-2 Transcription",
          detail:
            "Speech recognition detects spoken language, adds punctuation, identifies speakers, and records start/end timestamps for every word.",
        },
        {
          title: "Edit & Export Transcripts",
          detail:
            "Click any segment to jump to its exact video timestamp, edit text with autosave, or reset back to the original AI transcript anytime.",
        },
      ]}
      highlightsTitle="Built for Podcasters, Editors & Researchers"
      highlights={[
        "Every word retains start time, end time, confidence score, and speaker ID",
        "Original AI transcription is stored separately from your edited version",
        "Click-to-seek transcript sidebar synced to video playback",
        "Split, merge, add, or delete caption segments without re-transcribing",
        "Export clean timed text as SRT, VTT, or ASS files",
      ]}
      calloutTitle="Never Lose Your Original Transcript"
      calloutBody="CapGen stores both your ORIGINAL Deepgram output and your EDITED transcript separately in PostgreSQL. You can experiment with wording or re-group segments into 1-word, 3-word, or sentence blocks without ever paying for a second transcription."
      faqs={[
        {
          question: "Does video-to-text include punctuation and capitalization?",
          answer:
            "Yes. Deepgram Nova-2 smart formatting automatically applies punctuation and capitalization.",
        },
        {
          question: "Can it distinguish multiple speakers?",
          answer:
            "Yes. Speaker diarization is enabled so multi-speaker interviews and podcasts display speaker labels (S1, S2, etc.).",
        },
        {
          question: "What happens if I edit a word in the transcript?",
          answer:
            "Your edits autosave with debouncing and update the live video preview immediately, while the original AI transcript remains preserved.",
        },
        {
          question: "Which video formats can I transcribe?",
          answer: "MP4, MOV, and WebM videos with an audio track are supported.",
        },
      ]}
      relatedLinks={[
        {
          href: "/ai-subtitle-generator",
          label: "AI Subtitle Generator",
          description: "Turn transcribed speech into formatted subtitles.",
        },
        {
          href: "/srt-subtitle-generator",
          label: "SRT Subtitle Generator",
          description: "Download SubRip (.srt) files from your transcript.",
        },
        {
          href: "/blog/ai-transcription-vs-manual-transcription",
          label: "AI vs Manual Transcription",
          description: "When to use AI speech-to-text and how to review it.",
        },
      ]}
    />
  );
}
