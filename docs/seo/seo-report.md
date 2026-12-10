# CapGen — Technical SEO, Competitor Research & Keyword Strategy Report

## 1. Existing Application Audit (Pre-SEO Baseline)

- **Framework**: Next.js 16.5.1 (App Router) with React 19 + Tailwind CSS v4.
- **Public vs. Authenticated Routes**:
  - Public indexable: `/`, `/free-caption-generator`, `/ai-subtitle-generator`, `/video-caption-generator`, `/video-to-text`, `/srt-subtitle-generator`, `/vtt-subtitle-generator`, `/blog`, `/blog/[slug]`.
  - Non-indexable (`noindex, nofollow` + `robots.txt` disallow): `/login`, `/register`, `/dashboard`, `/upload`, `/projects/*`, `/billing`, `/settings`, `/admin`, `/api/*`.
- **Gaps Found & Fixed**:
  - Previously, only `/` existed as a public page, with no `metadataBase`, canonical URLs, Open Graph/Twitter cards, `robots.txt`, `sitemap.xml`, JSON-LD structured data, or educational content cluster.
  - Private/auth routes lacked explicit `noindex, nofollow` directives.

---

## 2. Competitor Analysis

| Competitor | Primary Positioning | Key Strengths | Content & Product Gaps CapGen Targets |
| --- | --- | --- | --- |
| **VEED.IO** | All-in-browser general video editor | 100+ languages, auto-translation, SRT/VTT/TXT + burned-in MP4 | Heavy editor UI; CapGen offers a focused caption-first workflow with transparent free limits |
| **Kapwing** | Collaborative cloud video editor | Fast cloud transcription, TikTok-style presets, EAA accessibility messaging | Paywalled exports/watermarks surprise users late; CapGen states Starter limits upfront |
| **Submagic** | Viral short-form clips (Reels/TikTok/Shorts) | Word-by-word dynamic highlighting, B-roll, auto-zoom | Focused on vertical shorts only; CapGen handles 9:16, 16:9, 1:1, and 4:5 equally |
| **Descript** | Text-based podcast & video editor | Edit video by editing text, studio sound, speaker labels | Steeper learning curve; CapGen focuses on fast caption styling + SRT/VTT/ASS/MP4 export |
| **Zubtitle** | Quick social media captioning | Auto-resizing, top headline banners, logo stamp | Less granular ASS animation & timestamp control than CapGen's timeline editor |
| **Happy Scribe** | Professional transcription & subtitling | 150+ languages, AI + human proofreading, Premiere/FCPXML | 10-minute one-time trial rather than recurring monthly free tier; minimal animated styling |
| **Flixier** | Cloud timeline editor & translation | Cloud rendering, multi-language localization | General NLE positioning rather than dedicated caption styling + ASS export |

---

## 3. Keyword-to-URL Mapping (Zero Cannibalization)

> **Data Integrity Note**: Search volume and keyword difficulty metrics require live Google Keyword Planner / Google Search Console / Ahrefs access and are therefore marked **Unverified** rather than fabricated.

| Target Primary Keyword | Search Intent | Assigned Canonical URL | Search Volume / KD |
| --- | --- | --- | --- |
| `AI Caption Generator` | Commercial / Product | `/` | Unverified |
| `Free Caption Generator`, `Free Video Caption Generator` | Free Tool | `/free-caption-generator` | Unverified |
| `AI Subtitle Generator`, `Automatic Subtitle Generator` | Commercial / Workflow | `/ai-subtitle-generator` | Unverified |
| `Video Caption Generator`, `Animated Video Captions` | Creator / Social | `/video-caption-generator` | Unverified |
| `Video to Text`, `AI Video Transcription` | Transcription | `/video-to-text` | Unverified |
| `SRT Subtitle Generator` | Format Tool | `/srt-subtitle-generator` | Unverified |
| `VTT Subtitle Generator` | Format Tool | `/vtt-subtitle-generator` | Unverified |
| `What is an AI caption generator` | Informational | `/blog/what-is-an-ai-caption-generator` | Unverified |
| `How to generate captions for videos automatically` | Informational / Tutorial | `/blog/how-to-generate-captions-for-videos-automatically` | Unverified |
| `SRT vs VTT` | Informational / Comparison | `/blog/srt-vs-vtt-whats-the-difference` | Unverified |
| `How to create subtitles from MP4 videos` | Informational / Tutorial | `/blog/how-to-create-subtitles-from-mp4-videos` | Unverified |
| `How to add captions to Instagram Reels` | Informational / Creator | `/blog/how-to-add-captions-to-instagram-reels` | Unverified |
| `AI transcription vs manual transcription` | Informational / Comparison | `/blog/ai-transcription-vs-manual-transcription` | Unverified |

---

## 4. Technical SEO & Structured Data

- **Metadata**: Canonical URLs, Open Graph, Twitter cards, and `metadataBase` configured via `src/lib/seo.ts`.
- **Sitemap (`src/app/sitemap.ts`)**: Dynamically lists `/` + 6 landing pages + `/blog` + 6 articles. Excludes all auth/private routes.
- **Robots (`src/app/robots.ts`)**: Allows public SEO routes, disallows `/dashboard`, `/upload`, `/projects/`, `/billing`, `/settings`, `/admin`, `/api/`, `/login`, `/register`, and links `/sitemap.xml`.
- **JSON-LD (`src/components/seo/json-ld.tsx`)**: `Organization`, `WebSite`, `SoftwareApplication` (free $0 offer only, no fake ratings/reviews), `BreadcrumbList`, and `Article`.

---

## 5. Analytics & Manual Configuration Required

1. **Google Analytics 4**: Set `NEXT_PUBLIC_GA_MEASUREMENT_ID="G-XXXXXXXXXX"` in `.env.local` and Vercel. `src/components/seo/analytics.tsx` loads GA4 with `anonymize_ip: true` and tracks non-PII events (`landing_cta_click`, `caption_generation_start`, `caption_generation_success`, `subtitle_export`, `mp4_export`).
2. **Google Search Console**: Set `NEXT_PUBLIC_GSC_VERIFICATION="<token>"` in Vercel, verify `capgen.resonance.org.in` (or `capgen-phi.vercel.app`), and submit `/sitemap.xml`.
3. **Bing Webmaster Tools**: Import from Google Search Console or verify via meta tag and submit `/sitemap.xml`.
4. **Core Web Vitals**: Run Lighthouse on `/` and `/free-caption-generator` after deployment and monitor real-user LCP/INP/CLS in Google Search Console once traffic accumulates.
