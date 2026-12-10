import { describe, it, expect } from "vitest";
import sitemap from "../src/app/sitemap";
import robots from "../src/app/robots";
import { buildSeoMetadata } from "../src/lib/seo";
import { BLOG_ARTICLES } from "../src/lib/blog-data";

describe("Technical SEO: Sitemap & Robots", () => {
  it("sitemap contains only public indexable routes and blog articles", () => {
    const entries = sitemap();
    const urls = entries.map((e) => e.url);

    expect(urls.some((u) => u.endsWith("/free-caption-generator"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/ai-subtitle-generator"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/video-caption-generator"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/video-to-text"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/srt-subtitle-generator"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/vtt-subtitle-generator"))).toBe(true);
    expect(urls.some((u) => u.endsWith("/blog"))).toBe(true);

    for (const article of BLOG_ARTICLES) {
      expect(urls.some((u) => u.endsWith(`/blog/${article.slug}`))).toBe(true);
    }

    const forbidden = [
      "/dashboard",
      "/upload",
      "/projects",
      "/billing",
      "/settings",
      "/admin",
      "/login",
      "/register",
      "/api/",
    ];
    for (const u of urls) {
      for (const f of forbidden) {
        expect(u).not.toContain(f);
      }
    }
  });

  it("robots.txt blocks private routes and references sitemap.xml", () => {
    const r = robots();
    expect(r.sitemap).toContain("/sitemap.xml");
    const rule = Array.isArray(r.rules) ? r.rules[0] : r.rules;
    expect(rule.disallow).toContain("/dashboard");
    expect(rule.disallow).toContain("/admin");
    expect(rule.disallow).toContain("/api/");
  });

  it("buildSeoMetadata generates canonical URLs and respects noIndex", () => {
    const pub = buildSeoMetadata({
      title: "Test",
      description: "Desc",
      path: "/free-caption-generator",
    });
    expect(pub.alternates?.canonical).toContain("/free-caption-generator");
    expect((pub.robots as { index: boolean }).index).toBe(true);

    const priv = buildSeoMetadata({
      title: "Private",
      description: "Desc",
      path: "/dashboard",
      noIndex: true,
    });
    expect((priv.robots as { index: boolean }).index).toBe(false);
  });

  it("blog articles have unique slugs and titles", () => {
    const slugs = new Set(BLOG_ARTICLES.map((a) => a.slug));
    const titles = new Set(BLOG_ARTICLES.map((a) => a.title));
    expect(slugs.size).toBe(BLOG_ARTICLES.length);
    expect(titles.size).toBe(BLOG_ARTICLES.length);
  });
});
