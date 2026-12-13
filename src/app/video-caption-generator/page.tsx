import type { Metadata } from "next";
import { buildSeoMetadata } from "@/lib/seo";
import { SeoLandingTemplate } from "@/components/seo/landing-template";

export const metadata: Metadata = buildSeoMetadata({
  title: "Video Caption Generator – Animated Captions for Reels, Shorts & YouTube",
  description:
    "Add animated captions to 9:16, 16:9, 1:1, and 4:5 videos online. Choose from 25 caption presets and 11 word-synced animations with live 60fps preview.",
  path: "/video-caption-generator",
});

export default function VideoCaptionGeneratorPage() {
  return (
    <SeoLandingTemplate
      path="/video-caption-generator"
      badge="9:16, 16:9, 1:1 & 4:5 Aspect Ratios"
      h1="Video Caption Generator with Animated Creator Presets"
      intro="Design retention-focused, animated captions for Instagram Reels, TikTok, YouTube Shorts, and widescreen podcasts without learning complex video editing timelines."
      schemaName="CapGen Video Caption Generator"
      schemaDescription="Online video caption generator with 25 presets, 11 word-synced animations, live 60fps preview, and aspect-ratio-safe rendering."
      workflowTitle="Built for Short-Form & Long-Form Video Creators"
      workflowSteps={[
        {
          title: "Upload Any Aspect Ratio",
          detail:
            "Supports 9:16 vertical, 16:9 landscape, 1:1 square, and 4:5 social feeds. Safe-area margins keep captions clear of platform UI.",
        },
        {
          title: "Pick From 25 Presets & 11 Animations",
          detail:
            "Switch between Classic, Bold Creator, Karaoke Highlight, Word Pop, Bounce, Neon, Retro, or Cinematic—each with real ASS animation tags.",
        },
        {
          title: "Live Preview & Consistent Export",
          detail:
            "Preview at 60fps in the browser using the exact shared configuration used by FFmpeg/libass during final MP4 rendering.",
        },
      ]}
      highlightsTitle="Granular Caption Customization"
      highlights={[
        "11 word-synced animations: Pop-in, Bounce, Fade-in, Fade-out, Scale-up, Word Highlight, Karaoke, Typewriter, Slide-up, Slide-down, and None",
        "Typography controls: 9 font families, size, weight (400–900), italic, uppercase, letter spacing, and line height",
        "Colors & backgrounds: custom HEX colors, solid/semi-transparent/rounded pill backgrounds, outlines, shadows, and glow",
        "Custom vertical positioning (top, center, bottom, or custom Y%) and left/center/right alignment",
        "Interactive bottom timeline with zoom controls and click-to-seek",
      ]}
      calloutTitle="What You Preview Is What You Export"
      calloutBody="CapGen shares a single caption configuration schema between the 60fps browser preview and the FFmpeg/libass ASS generator, minimizing visual drift between editing and your downloaded MP4."
      faqs={[
        {
          question: "Do animations actually render in the exported MP4?",
          answer:
            "Yes. Selected animations (such as Karaoke, Word Highlight, Pop-in, Bounce, Typewriter, and Slide-up) are compiled into ASS override tags and burned in via FFmpeg/libass.",
        },
        {
          question: "Will my video be stretched or cropped?",
          answer:
            "No. Exports preserve your original aspect ratio across 720p, 1080p, and Original resolution presets.",
        },
        {
          question: "Can I customize colors to match my brand?",
          answer:
            "Yes. You can enter any custom HEX color for primary text, active highlight words, background boxes, and outlines.",
        },
        {
          question: "Does it work for vertical 9:16 Reels and TikToks?",
          answer:
            "Yes. The grouping engine automatically tightens characters-per-line for 9:16 and 4:5 portrait videos.",
        },
      ]}
      relatedLinks={[
        {
          href: "/free-caption-generator",
          label: "Free Caption Generator",
          description: "Start free with 6 starter presets and 720p MP4 export.",
        },
        {
          href: "/blog/how-to-add-captions-to-instagram-reels",
          label: "Instagram Reels Captions Guide",
          description: "Best practices for sizing and placing 9:16 captions.",
        },
        {
          href: "/video-to-text",
          label: "Video to Text",
          description: "Extract and edit full word-level video transcripts.",
        },
      ]}
    />
  );
}

