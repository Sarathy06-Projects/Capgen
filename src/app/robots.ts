import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/free-caption-generator",
          "/ai-subtitle-generator",
          "/video-caption-generator",
          "/video-to-text",
          "/srt-subtitle-generator",
          "/vtt-subtitle-generator",
          "/blog",
        ],
        disallow: [
          "/dashboard",
          "/upload",
          "/projects/",
          "/billing",
          "/settings",
          "/admin",
          "/api/",
          "/login",
          "/register",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
