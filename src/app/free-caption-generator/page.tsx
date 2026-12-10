import type { Metadata } from "next";
import { buildSeoMetadata } from "@/lib/seo";
import { SeoLandingTemplate } from "@/components/seo/landing-template";

export const metadata: Metadata = buildSeoMetadata({
  title: "Free Caption Generator – Auto Caption Videos Online",
  description:
    "Generate video captions free online with CapGen Starter. Upload MP4, MOV, or WebM videos, edit transcripts, style captions, and export 720p MP4s or SRT, VTT, and ASS files.",
  path: "/free-caption-generator",
});

export default function FreeCaptionGeneratorPage() {
  return (
    <SeoLandingTemplate
      path="/free-caption-generator"
      badge="Starter Free Plan Included"
      h1="Free Caption Generator for Video Creators"
      intro="Create synchronized video captions online without installing desktop editing software. Upload an MP4, MOV, or WebM clip, generate word-level AI captions via Deepgram, customize from 6 free starter styles, and export."
      schemaName="CapGen Free Caption Generator"
      schemaDescription="Free online video caption generator with 1 monthly transcription minute, 5 MP4 exports up to 720p, and SRT/VTT/ASS subtitle downloads."
      workflowTitle="How to Generate Video Captions for Free"
      workflowSteps={[
        {
          title: "Upload your video",
          detail:
            "Drag and drop MP4, MOV, or WebM files up to 250 MB (up to 60 seconds on the Starter plan) using encrypted direct object-storage uploads.",
        },
        {
          title: "Edit transcript & choose a style",
          detail:
            "Review word-level timestamps, fix any spelling inline, and preview 6 free starter presets including Classic, Minimal White, Bold Creator, and Karaoke Highlight.",
        },
        {
          title: "Export MP4 or subtitle files",
          detail:
            "Render up to 5 captioned 720p MP4 videos per month (with a subtle CapGen.ai watermark on Free) or download clean SRT, VTT, and ASS files.",
        },
      ]}
      highlightsTitle="What's Included in the Free Starter Plan"
      highlights={[
        "1 AI transcription minute per month",
        "Up to 5 MP4 video exports per month (720p HD)",
        "6 starter caption presets (Classic, Minimal White, Bold Creator, Karaoke Highlight, Word Pop, Boxed Captions)",
        "Full word-level and timestamp editing in the studio timeline",
        "SRT, VTT, and ASS subtitle track exports",
        "Up to 10 saved projects and 2 GB object storage",
      ]}
      calloutTitle="Transparent Free Limits — Upgrade Only When Needed"
      calloutBody="Unlike tools that hide export locks until after you finish editing, CapGen shows your monthly transcription minutes, export count, and resolution limits upfront. Free exports include a subtle CapGen.ai watermark and 720p MP4 output; Creator Pro removes the watermark and unlocks 1080p/original resolution plus all 20 presets."
      faqs={[
        {
          question: "Is the Free Caption Generator really free?",
          answer:
            "Yes. The Starter plan is $0/month and includes 1 transcription minute per month, 5 MP4 exports up to 720p (with a subtle watermark), and SRT/VTT/ASS subtitle downloads.",
        },
        {
          question: "What video formats are supported?",
          answer:
            "You can upload MP4, MOV, and WebM videos in 9:16 portrait, 16:9 landscape, 1:1 square, or 4:5 aspect ratios.",
        },
        {
          question: "Can I edit the captions before exporting?",
          answer:
            "Yes. Every word retains its own timestamp, and you can edit text, adjust start/end times, split or merge caption groups, and re-group words without re-transcribing.",
        },
        {
          question: "Do I need to install FFmpeg or desktop software?",
          answer:
            "No. Transcription runs via Deepgram in the cloud, and you can render MP4s directly in your browser using FFmpeg.wasm or via the cloud worker.",
        },
      ]}
      relatedLinks={[
        {
          href: "/ai-subtitle-generator",
          label: "AI Subtitle Generator",
          description:
            "Learn how Deepgram speech-to-text generates synchronized subtitles.",
        },
        {
          href: "/srt-subtitle-generator",
          label: "SRT Subtitle Generator",
          description:
            "Export SubRip (.srt) files for YouTube and video editors.",
        },
        {
          href: "/blog/how-to-generate-captions-for-videos-automatically",
          label: "Auto-Captioning Guide",
          description:
            "Step-by-step tutorial for generating accurate video captions.",
        },
      ]}
    />
  );
}
