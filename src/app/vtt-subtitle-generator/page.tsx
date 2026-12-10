import type { Metadata } from "next";
import { buildSeoMetadata } from "@/lib/seo";
import { SeoLandingTemplate } from "@/components/seo/landing-template";

export const metadata: Metadata = buildSeoMetadata({
  title: "VTT Subtitle Generator – Create WebVTT (.vtt) Files Online",
  description:
    "Generate valid WebVTT (.vtt) subtitle tracks from MP4, MOV, and WebM videos online. Ideal for HTML5 <track> elements, course platforms, and web video players.",
  path: "/vtt-subtitle-generator",
});

export default function VttSubtitleGeneratorPage() {
  return (
    <SeoLandingTemplate
      path="/vtt-subtitle-generator"
      badge="WebVTT (.vtt) Format"
      h1="VTT Subtitle Generator for HTML5 & Web Video Players"
      intro="Generate W3C-standard WebVTT (.vtt) caption tracks from your videos using AI speech recognition. Edit cues in our timeline editor and download clean .vtt files ready for web players and LMS platforms."
      schemaName="CapGen VTT Subtitle Generator"
      schemaDescription="Online WebVTT (.vtt) subtitle generator for HTML5 video players, LMS platforms, and web accessibility."
      workflowTitle="Generate WebVTT (.vtt) Tracks Online"
      workflowSteps={[
        {
          title: "Upload Your Video",
          detail:
            "Upload MP4, MOV, or WebM videos and automatically transcribe speech with Deepgram Nova-2.",
        },
        {
          title: "Review Cues & Timestamps",
          detail:
            "Verify punctuation, adjust start and end times, and split or merge long cues for comfortable reading speed.",
        },
        {
          title: "Export UTF-8 .VTT",
          detail:
            "Download a properly formatted WEBVTT file with HH:MM:SS.mmm dot-separated timestamps ready for HTML5 <track> tags.",
        },
      ]}
      highlightsTitle="Built for Web Accessibility & HTML5 Video"
      highlights={[
        "Valid WEBVTT header and HH:MM:SS.mmm millisecond formatting",
        "Works with HTML5 <video><track kind=\"captions\" /></video>",
        "Compatible with Video.js, Plyr, Mux, Vimeo, and LMS platforms",
        "Instant download from any captioned project",
        "Also supports SRT, ASS, and burned-in MP4 export",
      ]}
      calloutTitle="WebVTT vs. SRT for Web Applications"
      calloutBody="While SRT is standard for social uploads and desktop NLEs, WebVTT (.vtt) is the native standard for HTML5 browsers and web video players. CapGen lets you generate both formats from a single transcript."
      faqs={[
        {
          question: "What is a VTT file?",
          answer:
            "WebVTT (Web Video Text Tracks) is the W3C standard plain-text format for displaying timed captions and subtitles in HTML5 video players.",
        },
        {
          question: "How is VTT different from SRT?",
          answer:
            "WebVTT starts with a WEBVTT header and uses a period (.) before milliseconds (00:00:01.250), whereas SRT uses a comma (00:00:01,250).",
        },
        {
          question: "Can I edit the VTT cues before downloading?",
          answer:
            "Yes. Edit any text or timestamp in the studio transcript sidebar and export immediately.",
        },
        {
          question: "Is UTF-8 supported for non-English languages?",
          answer:
            "Yes. All exported VTT files are encoded in UTF-8.",
        },
      ]}
      relatedLinks={[
        {
          href: "/srt-subtitle-generator",
          label: "SRT Subtitle Generator",
          description: "Need SubRip (.srt) instead? Export SRT in one click.",
        },
        {
          href: "/blog/srt-vs-vtt-whats-the-difference",
          label: "SRT vs VTT Comparison",
          description: "Learn when to choose VTT vs SRT for your workflow.",
        },
        {
          href: "/free-caption-generator",
          label: "Free Caption Generator",
          description: "Try CapGen free with 15 transcription minutes/month.",
        },
      ]}
    />
  );
}
