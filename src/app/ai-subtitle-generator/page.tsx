import type { Metadata } from "next";
import { buildSeoMetadata } from "@/lib/seo";
import { SeoLandingTemplate } from "@/components/seo/landing-template";

export const metadata: Metadata = buildSeoMetadata({
  title: "AI Subtitle Generator – Automatic Video Subtitles Online",
  description:
    "Generate accurate, timestamped subtitles automatically using Deepgram AI speech recognition. Edit transcripts, customize styles, and export MP4, SRT, VTT, or ASS.",
  path: "/ai-subtitle-generator",
});

export default function AiSubtitleGeneratorPage() {
  return (
    <SeoLandingTemplate
      path="/ai-subtitle-generator"
      badge="Deepgram Nova-2 Speech Recognition"
      h1="AI Subtitle Generator with Word-Level Precision"
      intro="Turn spoken dialogue in any video into cleanly segmented, synchronized subtitles. CapGen pairs Deepgram Nova-2 speech recognition with a configurable grouping engine so your subtitles never overlap or overflow safe areas."
      schemaName="CapGen AI Subtitle Generator"
      schemaDescription="Automatic AI subtitle generator powered by Deepgram Nova-2 with word-level timestamps, speaker identification, and SRT/VTT/ASS/MP4 export."
      workflowTitle="End-to-End Automatic Subtitle Pipeline"
      workflowSteps={[
        {
          title: "1. Upload & Speech Extraction",
          detail:
            "Upload MP4, MOV, or WebM videos. Speech is processed by Deepgram Nova-2 with automatic language detection, punctuation, and speaker identification.",
        },
        {
          title: "2. Intelligent Subtitle Grouping",
          detail:
            "Word-level timestamps are grouped automatically by speaking pauses, punctuation, character limits, and video aspect ratio (1-word to sentence-level).",
        },
        {
          title: "3. Style, Review & Export",
          detail:
            "Fine-tune text and timestamps in the studio editor, apply any of 20 presets, and export burned-in MP4 or standalone SRT, VTT, and ASS subtitle files.",
        },
      ]}
      highlightsTitle="Captions vs. Subtitles — How CapGen Handles Both"
      highlights={[
        "Closed & open subtitles: export sidecar SRT/VTT tracks for players, or burn styled ASS subtitles directly into MP4",
        "Automatic language detection plus manual selection (English, Spanish, French, German, Portuguese, Hindi, Japanese, Korean, Arabic, Chinese)",
        "Speaker diarization labels to distinguish multiple speakers in interviews and podcasts",
        "Original AI transcript is preserved separately so you can reset edits anytime",
        "Changing fonts, colors, or animations never triggers extra transcription charges",
      ]}
      calloutTitle="Built for Accuracy & Speed"
      calloutBody="Every recognized word keeps its exact start time, end time, and confidence score. When you switch between 2-word, 3-word, or sentence grouping, CapGen re-groups your existing timestamps instantaneously without re-running speech recognition."
      faqs={[
        {
          question: "What is the difference between captions and subtitles?",
          answer:
            "Captions are primarily designed for accessibility and include dialogue plus speaker context, while subtitles focus on transcribing spoken dialogue for viewers watching with sound off or in another language. CapGen supports both workflows.",
        },
        {
          question: "Which subtitle file formats can I export?",
          answer:
            "You can download SRT (.srt), WebVTT (.vtt), and Advanced SubStation Alpha (.ass) files, or render an MP4 video with burned-in subtitles.",
        },
        {
          question: "How accurate is timestamp synchronization?",
          answer:
            "Deepgram Nova-2 returns word-level start and end timestamps, and our grouping engine prevents overlapping cues and respects video duration bounds.",
        },
        {
          question: "Can I select the spoken language manually?",
          answer:
            "Yes. You can use automatic language detection or explicitly select from supported languages before uploading.",
        },
      ]}
      relatedLinks={[
        {
          href: "/srt-subtitle-generator",
          label: "SRT Subtitle Generator",
          description: "Generate SubRip (.srt) files for YouTube and NLEs.",
        },
        {
          href: "/vtt-subtitle-generator",
          label: "VTT Subtitle Generator",
          description: "Create WebVTT (.vtt) tracks for HTML5 web players.",
        },
        {
          href: "/blog/srt-vs-vtt-whats-the-difference",
          label: "SRT vs VTT Guide",
          description: "Compare SRT and VTT formats for web and social.",
        },
      ]}
    />
  );
}
