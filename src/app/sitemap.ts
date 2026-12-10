import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/seo";
import { BLOG_ARTICLES } from "@/lib/blog-data";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  const staticRoutes = [
    { path: "/", priority: 1.0, changeFrequency: "weekly" as const },
    {
      path: "/free-caption-generator",
      priority: 0.9,
      changeFrequency: "weekly" as const,
    },
    {
      path: "/ai-subtitle-generator",
      priority: 0.9,
      changeFrequency: "weekly" as const,
    },
    {
      path: "/video-caption-generator",
      priority: 0.9,
      changeFrequency: "weekly" as const,
    },
    {
      path: "/video-to-text",
      priority: 0.85,
      changeFrequency: "weekly" as const,
    },
    {
      path: "/srt-subtitle-generator",
      priority: 0.85,
      changeFrequency: "weekly" as const,
    },
    {
      path: "/vtt-subtitle-generator",
      priority: 0.85,
      changeFrequency: "weekly" as const,
    },
    { path: "/blog", priority: 0.8, changeFrequency: "weekly" as const },
  ];

  const blogRoutes = BLOG_ARTICLES.map((article) => ({
    url: absoluteUrl(`/blog/${article.slug}`),
    lastModified: new Date(article.updatedAt),
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  return [
    ...staticRoutes.map((r) => ({
      url: absoluteUrl(r.path),
      lastModified: now,
      changeFrequency: r.changeFrequency,
      priority: r.priority,
    })),
    ...blogRoutes,
  ];
}
