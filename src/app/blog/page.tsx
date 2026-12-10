import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, BookOpen } from "lucide-react";
import { BLOG_ARTICLES } from "@/lib/blog-data";
import { MarketingShell } from "@/components/seo/marketing-shell";
import { buildSeoMetadata, absoluteUrl } from "@/lib/seo";
import { JsonLd, buildBreadcrumbSchema } from "@/components/seo/json-ld";

export const metadata: Metadata = buildSeoMetadata({
  title: "Video Captioning, Subtitle & Transcription Guides",
  description:
    "Practical guides on AI caption generation, SRT vs VTT subtitle formats, Instagram Reels safe areas, and video-to-text transcription workflows.",
  path: "/blog",
});

export default function BlogIndexPage() {
  return (
    <MarketingShell>
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: "Home", url: absoluteUrl("/") },
          { name: "Guides", url: absoluteUrl("/blog") },
        ])}
      />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-700 mb-4">
            <BookOpen className="h-3.5 w-3.5 text-indigo-600" />
            CapGen Resources
          </span>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-zinc-900">
            Video Captioning &amp; Subtitle Guides
          </h1>
          <p className="mt-3 text-base text-zinc-600">
            Step-by-step tutorials on AI caption generation, subtitle file
            formats, and creator editing workflows.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {BLOG_ARTICLES.map((article) => (
            <article
              key={article.slug}
              className="rounded-xl border border-zinc-200 bg-white p-6 flex flex-col justify-between hover:border-indigo-300 transition-colors"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-zinc-500 mb-3">
                  <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 font-medium text-zinc-700">
                    {article.cluster}
                  </span>
                  <span>{article.readingTime}</span>
                </div>
                <h2 className="text-lg font-semibold text-zinc-900 leading-snug">
                  <Link
                    href={`/blog/${article.slug}`}
                    className="hover:text-indigo-600 transition-colors"
                  >
                    {article.title}
                  </Link>
                </h2>
                <p className="mt-2 text-sm text-zinc-600 leading-relaxed">
                  {article.description}
                </p>
              </div>

              <div className="mt-5 pt-4 border-t border-zinc-100 flex items-center justify-between text-xs">
                <span className="text-zinc-400">{article.updatedAt}</span>
                <Link
                  href={`/blog/${article.slug}`}
                  className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:text-indigo-700"
                >
                  Read guide
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </div>
    </MarketingShell>
  );
}
