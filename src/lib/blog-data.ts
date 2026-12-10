export interface BlogArticle {
  slug: string;
  title: string;
  description: string;
  cluster:
    | "Caption Generator"
    | "Subtitle Generator"
    | "Creator Workflow"
    | "Transcription";
  publishedAt: string;
  updatedAt: string;
  readingTime: string;
  relatedTool: { href: string; label: string };
  relatedSlugs: string[];
  sections: Array<{
    heading: string;
    paragraphs: string[];
    bullets?: string[];
  }>;
}

export const BLOG_ARTICLES: BlogArticle[] = [
  {
    slug: "what-is-an-ai-caption-generator",
    title: "What Is an AI Caption Generator and How Does It Work?",
    description:
      "Learn how AI caption generators convert video speech into synchronized word-level captions, group phrases for readability, and export MP4 or SRT/VTT files.",
    cluster: "Caption Generator",
    publishedAt: "2026-12-01",
    updatedAt: "2026-12-10",
    readingTime: "4 min read",
    relatedTool: { href: "/", label: "Try CapGen AI Caption Generator" },
    relatedSlugs: [
      "how-to-generate-captions-for-videos-automatically",
      "ai-transcription-vs-manual-transcription",
    ],
    sections: [
      {
        heading: "How AI Captioning Replaces Manual Timecoding",
        paragraphs: [
          "An AI caption generator uses automatic speech recognition (ASR) to transcribe spoken audio from a video and attach exact start and end timestamps to every word. Instead of scrubbing through a timeline and typing each line manually, creators receive synchronized caption groups in seconds.",
          "Modern pipelines like CapGen use Deepgram Nova-2 to capture punctuation, language detection, and speaker labels alongside word-level timing.",
        ],
      },
      {
        heading: "From Word Timestamps to Readable Caption Groups",
        paragraphs: [
          "Raw speech-to-text is only half the job. A readable caption must break at natural speaking pauses, respect punctuation, and fit inside safe viewing margins for 9:16 vertical or 16:9 widescreen video.",
        ],
        bullets: [
          "Single-word or two-word grouping for high-tempo Reels and TikTok hooks",
          "Three- to four-word grouping for talking-head explainers",
          "Sentence-based grouping for podcasts, tutorials, and YouTube videos",
        ],
      },
      {
        heading: "Burned-In Captions vs. Sidecar Subtitle Files",
        paragraphs: [
          "Once your transcript is reviewed, you can either burn styled animations (like Karaoke Highlight or Pop-in) directly into an MP4 file or download sidecar SRT, VTT, or ASS tracks for YouTube and web players.",
        ],
      },
    ],
  },
  {
    slug: "how-to-generate-captions-for-videos-automatically",
    title: "How to Generate Captions for Videos Automatically (Step-by-Step)",
    description:
      "A practical workflow to upload MP4, MOV, or WebM videos, generate word-accurate AI captions, customize styles, and export without desktop editing software.",
    cluster: "Caption Generator",
    publishedAt: "2026-12-02",
    updatedAt: "2026-12-10",
    readingTime: "5 min read",
    relatedTool: {
      href: "/free-caption-generator",
      label: "Open Free Caption Generator",
    },
    relatedSlugs: [
      "what-is-an-ai-caption-generator",
      "how-to-create-subtitles-from-mp4-videos",
    ],
    sections: [
      {
        heading: "Step 1: Prepare and Upload Your Video",
        paragraphs: [
          "Export your video in MP4, MOV, or WebM with a clear audio track. In CapGen, uploads go directly to encrypted object storage and trigger automatic speech recognition.",
        ],
      },
      {
        heading: "Step 2: Review Words and Adjust Grouping",
        paragraphs: [
          "Even strong speech-to-text models can misspell niche product names or acronyms. Use the transcript sidebar to fix spelling inline, split or merge groups, and switch grouping density without re-running transcription.",
        ],
      },
      {
        heading: "Step 3: Style and Export Your Final Video",
        paragraphs: [
          "Choose a preset that contrasts cleanly against your footage—high-contrast outlines or rounded pill backgrounds work best on bright backgrounds. Then export a burned-in MP4 or download SRT/VTT/ASS tracks.",
        ],
      },
    ],
  },
  {
    slug: "srt-vs-vtt-whats-the-difference",
    title: "SRT vs VTT: What Is the Difference Between Subtitle Formats?",
    description:
      "Compare SubRip (.srt) and WebVTT (.vtt) syntax, timestamps, player compatibility, and when to use each subtitle format.",
    cluster: "Subtitle Generator",
    publishedAt: "2026-12-03",
    updatedAt: "2026-12-10",
    readingTime: "4 min read",
    relatedTool: {
      href: "/srt-subtitle-generator",
      label: "Open SRT Subtitle Generator",
    },
    relatedSlugs: [
      "how-to-create-subtitles-from-mp4-videos",
      "how-to-generate-captions-for-videos-automatically",
    ],
    sections: [
      {
        heading: "Timestamp and File Header Differences",
        paragraphs: [
          "SubRip (.srt) and WebVTT (.vtt) are both plain-text subtitle formats, but their syntax differs slightly. SRT starts directly with cue number 1 and uses a comma for milliseconds (00:00:01,250). WebVTT begins with a mandatory WEBVTT header and uses a period for milliseconds (00:00:01.250).",
        ],
      },
      {
        heading: "When to Use SRT vs. WebVTT",
        paragraphs: [
          "Choose the format that matches your publishing destination:",
        ],
        bullets: [
          "Use SRT for YouTube Studio, Facebook, LinkedIn, Premiere Pro, DaVinci Resolve, and VLC.",
          "Use WebVTT for HTML5 <video> <track> elements, Video.js, Mux, and online course platforms.",
          "Use ASS (Advanced SubStation Alpha) when you want burned-in typography, boxes, and word-level animations via FFmpeg/libass.",
        ],
      },
    ],
  },
  {
    slug: "how-to-create-subtitles-from-mp4-videos",
    title: "How to Create Subtitles from MP4 Videos Online",
    description:
      "Turn any MP4 video into synchronized SRT, VTT, or burned-in subtitles using AI speech recognition and an online timeline editor.",
    cluster: "Subtitle Generator",
    publishedAt: "2026-12-04",
    updatedAt: "2026-12-10",
    readingTime: "4 min read",
    relatedTool: {
      href: "/ai-subtitle-generator",
      label: "Open AI Subtitle Generator",
    },
    relatedSlugs: [
      "srt-vs-vtt-whats-the-difference",
      "how-to-generate-captions-for-videos-automatically",
    ],
    sections: [
      {
        heading: "Why MP4 Is the Ideal Source Format",
        paragraphs: [
          "MP4 (H.264 video + AAC audio) is universally supported by browsers and speech-to-text pipelines. When you upload an MP4 to CapGen, Deepgram extracts spoken words and timestamps directly without requiring manual audio conversion.",
        ],
      },
      {
        heading: "Keeping Subtitles Non-Overlapping and Readable",
        paragraphs: [
          "Good subtitles avoid overlapping cues and limit characters per line so viewers can read comfortably. CapGen's caption grouper enforces non-overlapping boundaries and adjusts line width automatically for portrait and landscape MP4s.",
        ],
      },
    ],
  },
  {
    slug: "how-to-add-captions-to-instagram-reels",
    title: "How to Add Animated Captions to Instagram Reels (9:16 Safe Areas)",
    description:
      "Best practices for styling, sizing, and positioning animated captions on 9:16 Instagram Reels, TikTok, and YouTube Shorts.",
    cluster: "Creator Workflow",
    publishedAt: "2026-12-05",
    updatedAt: "2026-12-10",
    readingTime: "4 min read",
    relatedTool: {
      href: "/video-caption-generator",
      label: "Open Video Caption Generator",
    },
    relatedSlugs: [
      "how-to-generate-captions-for-videos-automatically",
      "what-is-an-ai-caption-generator",
    ],
    sections: [
      {
        heading: "Respect 9:16 Platform Safe Areas",
        paragraphs: [
          "On Instagram Reels and TikTok, the bottom 15–20% of the frame is covered by captions, audio labels, and profile buttons, while the right edge holds like/comment icons. Placing your captions at 65–75% vertical height or centered keeps every word unobstructed.",
        ],
      },
      {
        heading: "Use Short Phrase Grouping and High Contrast",
        paragraphs: [
          "Two-word or three-word groups with a bold outline or rounded dark pill background are much easier to scan on a phone screen than dense 12-word sentences. Word Highlight and Karaoke animations help guide the viewer's eye in sync with your voice.",
        ],
      },
    ],
  },
  {
    slug: "ai-transcription-vs-manual-transcription",
    title: "AI Transcription vs Manual Transcription: How to Choose",
    description:
      "Compare speed, cost, editing workflow, and accuracy between AI video transcription and manual transcription.",
    cluster: "Transcription",
    publishedAt: "2026-12-06",
    updatedAt: "2026-12-10",
    readingTime: "4 min read",
    relatedTool: {
      href: "/video-to-text",
      label: "Open Video to Text Tool",
    },
    relatedSlugs: [
      "what-is-an-ai-caption-generator",
      "how-to-create-subtitles-from-mp4-videos",
    ],
    sections: [
      {
        heading: "Speed and Word-Level Timing",
        paragraphs: [
          "Manual transcription and timecoding often take 4x to 6x the runtime of a video. AI transcription via Deepgram Nova-2 produces punctuated text, speaker labels, and per-word timestamps in seconds.",
        ],
      },
      {
        heading: "The Hybrid Workflow: AI Draft + Quick Human Review",
        paragraphs: [
          "For most creators, podcasters, and marketing teams, the best workflow is AI-first with a fast human pass in an interactive transcript editor. CapGen keeps your original AI transcript intact while letting you polish proper nouns and punctuation before exporting.",
        ],
      },
    ],
  },
];

export function getBlogArticle(slug: string): BlogArticle | undefined {
  return BLOG_ARTICLES.find((a) => a.slug === slug);
}
