import type { Metadata } from "next";
import { HomePageContent } from "@/components/seo/home-page-content";
import { MarketingShell } from "@/components/seo/marketing-shell";
import { buildSeoMetadata, SITE_URL } from "@/lib/seo";
import {
  JsonLd,
  buildOrganizationSchema,
  buildWebsiteSchema,
  buildSoftwareApplicationSchema,
} from "@/components/seo/json-ld";

export const metadata: Metadata = buildSeoMetadata({
  title: "AI Caption Generator for Video | CapGen",
  description:
    "Create editable AI captions for MP4, MOV, and WebM videos. Style word-level captions, edit timing, and export captioned MP4, SRT, VTT, or ASS files with CapGen.",
  path: "/",
});

export default function HomePage() {
  return (
    <MarketingShell>
      <JsonLd
        data={[
          buildOrganizationSchema(SITE_URL),
          buildWebsiteSchema(SITE_URL),
          buildSoftwareApplicationSchema({
            name: "CapGen AI Caption Generator",
            description:
              "Create and edit word-timed captions for video, then export MP4, SRT, VTT, or ASS files.",
            url: SITE_URL,
          }),
        ]}
      />
      <HomePageContent />
    </MarketingShell>
  );
}
