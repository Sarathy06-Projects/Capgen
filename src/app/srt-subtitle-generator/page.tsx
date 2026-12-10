import type { Metadata } from "next";
import { buildSeoMetadata } from "@/lib/seo";
import { SeoLandingTemplate } from "@/components/seo/landing-template";

export const metadata: Metadata = buildSeoMetadata({
  title: "SRT Subtitle Generator – Create .SRT Files from Video Online",
  description:
    "Generate accurate .SRT subtitle files from MP4, MOV, and WebM videos automatically. Edit timings online and download SubRip (.srt) files for YouTube and Premiere Pro.",
  path: "/srt-subtitle-generator",
});

export default function SrtSubtitleGeneratorPage() {
  return (
    <SeoLandingTemplate
      path="/srt-subtitle-generator"
      badge="SubRip (.srt) Format"
      h1="SRT Subtitle Generator for YouTube, Vimeo & Video Editors"
      intro="Convert spoken video into clean, properly formatted SubRip (.srt) subtitle files with millisecond-accurate timecodes, punctuation, and non-overlapping cues."
      schemaName="CapGen SRT Subtitle Generator"
      schemaDescription="Online SRT subtitle generator that converts MP4, MOV, and WebM videos into synchronized SubRip (.srt) files."
      workflowTitle="Create Clean .SRT Files in 3 Steps"
      workflowSteps={[
        {
          title: "Upload MP4, MOV, or WebM",
          detail:
            "Upload your video directly and let Deepgram Nova-2 extract word-level timestamps and punctuation.",
        },
        {
          title: "Adjust Line Grouping & Timings",
          detail:
            "Group captions by 2–4 words or full sentences, edit start/end timestamps, and verify sync in the live video player.",
        },
        {
          title: "Download .SRT Instantly",
          detail:
            "Open Export and click SRT to download a UTF-8 SubRip file ready for YouTube Studio, Premiere Pro, DaVinci Resolve, or Final Cut.",
        },
      ]}
      highlightsTitle="Compliant SubRip (.srt) Formatting"
      highlights={[
        "Standard HH:MM:SS,mmm --> HH:MM:SS,mmm millisecond timecodes",
        "Strict non-overlapping cue validation across adjacent subtitles",
        "Preserves punctuation and speaker breaks",
        "Instant UTF-8 .srt download with zero rendering wait",
        "Also export VTT or ASS from the same project",
      ]}
      calloutTitle="Why SRT Remains the Universal Subtitle Standard"
      calloutBody="SubRip (.srt) is supported by YouTube, Vimeo, LinkedIn, Facebook, VLC, Adobe Premiere Pro, and DaVinci Resolve. Generating an accurate SRT file lets viewers toggle closed captions on or off without re-encoding your video."
      faqs={[
        {
          question: "What is an SRT file?",
          answer:
            "An SRT (SubRip Subtitle) file is a plain-text subtitle format containing sequential cue numbers, start and end timestamps, and caption text.",
        },
        {
          question: "Can I upload CapGen SRT files to YouTube?",
          answer:
            "Yes. CapGen exports standard UTF-8 .srt files with HH:MM:SS,mmm timecodes accepted directly by YouTube Studio.",
        },
        {
          question: "Does CapGen prevent overlapping SRT timestamps?",
          answer:
            "Yes. Our caption grouping engine enforces non-overlapping start and end times across all adjacent cues.",
        },
        {
          question: "Can I also download VTT or burned-in MP4?",
          answer:
            "Yes. Every project supports SRT, VTT, ASS, and burned-in MP4 exports.",
        },
      ]}
      relatedLinks={[
        {
          href: "/vtt-subtitle-generator",
          label: "VTT Subtitle Generator",
          description: "Export WebVTT (.vtt) tracks for HTML5 web players.",
        },
        {
          href: "/blog/srt-vs-vtt-whats-the-difference",
          label: "SRT vs VTT: What's the Difference?",
          description: "Detailed comparison of SubRip and WebVTT formats.",
        },
        {
          href: "/ai-subtitle-generator",
          label: "AI Subtitle Generator",
          description: "Explore the full automatic subtitle workflow.",
        },
      ]}
    />
  );
}
