import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { BLOG_ARTICLES, getBlogArticle } from "@/lib/blog-data";
import { MarketingShell } from "@/components/seo/marketing-shell";
import { buildSeoMetadata, absoluteUrl } from "@/lib/seo";
import { JsonLd, buildBreadcrumbSchema } from "@/components/seo/json-ld";

export function generateStaticParams() {
  return BLOG_ARTICLES.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const article = getBlogArticle(slug);
  if (!article) return {};

  return buildSeoMetadata({
    title: article.title,
    description: article.description,
    path: `/blog/${article.slug}`,
    type: "article",
    publishedTime: article.publishedAt,
    modifiedTime: article.updatedAt,
  });
}

export default async function BlogArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = getBlogArticle(slug);
  if (!article) notFound();

  const articleUrl = absoluteUrl(`/blog/${article.slug}`);
  const relatedArticles = article.relatedSlugs
    .map((s) => getBlogArticle(s))
    .filter((a): a is NonNullable<typeof a> => Boolean(a));

  return (
    <MarketingShell>
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "Article",
            headline: article.title,
            description: article.description,
            datePublished: article.publishedAt,
            dateModified: article.updatedAt,
            mainEntityOfPage: articleUrl,
            author: { "@type": "Organization", name: "CapGen" },
            publisher: { "@type": "Organization", name: "CapGen" },
          },
          buildBreadcrumbSchema([
            { name: "Home", url: absoluteUrl("/") },
            { name: "Guides", url: absoluteUrl("/blog") },
            { name: article.title, url: articleUrl },
          ]),
        ]}
      />

      <article className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <Link
          href="/blog"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900 mb-6"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All Guides
        </Link>

        <header>
          <div className="flex items-center gap-3 text-xs text-zinc-500 mb-3">
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 font-medium text-indigo-700">
              {article.cluster}
            </span>
            <span>{article.readingTime}</span>
            <span>Updated {article.updatedAt}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-zinc-900 leading-tight">
            {article.title}
          </h1>
          <p className="mt-4 text-base text-zinc-600 leading-relaxed">
            {article.description}
          </p>
        </header>

        <div className="mt-8 space-y-8 border-t border-zinc-200 pt-8">
          {article.sections.map((section) => (
            <section key={section.heading}>
              <h2 className="text-xl font-semibold text-zinc-900">
                {section.heading}
              </h2>
              <div className="mt-3 space-y-3 text-sm sm:text-base text-zinc-700 leading-relaxed">
                {section.paragraphs.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </div>
              {section.bullets && (
                <ul className="mt-3 list-disc pl-5 space-y-1.5 text-sm sm:text-base text-zinc-700">
                  {section.bullets.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>

        <aside className="mt-10 rounded-xl border border-indigo-200 bg-indigo-50/60 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-semibold text-zinc-900 text-base">
              Ready to try it on your own video?
            </h2>
            <p className="mt-1 text-xs text-zinc-600">
              Upload MP4, MOV, or WebM and generate word-accurate captions in
              seconds.
            </p>
          </div>
          <Link
            href={article.relatedTool.href}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 shrink-0"
          >
            {article.relatedTool.label}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </aside>

        {relatedArticles.length > 0 && (
          <section className="mt-12 border-t border-zinc-200 pt-8">
            <h2 className="text-base font-semibold text-zinc-900 mb-4">
              Related Guides
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {relatedArticles.map((rel) => (
                <Link
                  key={rel.slug}
                  href={`/blog/${rel.slug}`}
                  className="rounded-xl border border-zinc-200 bg-white p-4 hover:border-indigo-300 transition-colors"
                >
                  <div className="font-medium text-sm text-zinc-900">
                    {rel.title}
                  </div>
                  <p className="mt-1 text-xs text-zinc-500">
                    {rel.readingTime}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        )}
      </article>
    </MarketingShell>
  );
}
