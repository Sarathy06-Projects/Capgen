import Link from "next/link";
import { Check, ArrowRight, Sparkles } from "lucide-react";
import { MarketingShell } from "@/components/seo/marketing-shell";
import {
  JsonLd,
  buildBreadcrumbSchema,
  buildSoftwareApplicationSchema,
} from "@/components/seo/json-ld";
import { absoluteUrl } from "@/lib/seo";
import { HomeHeroActions } from "@/components/home-cta";

export interface LandingFaq {
  question: string;
  answer: string;
}

export interface LandingRelatedLink {
  href: string;
  label: string;
  description: string;
}

export interface SeoLandingProps {
  path: string;
  badge: string;
  h1: string;
  intro: string;
  schemaName: string;
  schemaDescription: string;
  workflowTitle: string;
  workflowSteps: Array<{ title: string; detail: string }>;
  highlightsTitle: string;
  highlights: string[];
  calloutTitle: string;
  calloutBody: string;
  faqs: LandingFaq[];
  relatedLinks: LandingRelatedLink[];
}

export function SeoLandingTemplate(props: SeoLandingProps) {
  const pageUrl = absoluteUrl(props.path);

  return (
    <MarketingShell>
      <JsonLd
        data={[
          buildSoftwareApplicationSchema({
            name: props.schemaName,
            description: props.schemaDescription,
            url: pageUrl,
          }),
          buildBreadcrumbSchema([
            { name: "Home", url: absoluteUrl("/") },
            { name: props.h1, url: pageUrl },
          ]),
        ]}
      />

      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-14 pb-12">
        <div className="max-w-3xl">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-700 mb-5">
            <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
            {props.badge}
          </span>
          <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-zinc-900 leading-[1.12]">
            {props.h1}
          </h1>
          <p className="mt-5 text-lg text-zinc-600 leading-relaxed">
            {props.intro}
          </p>
          <HomeHeroActions />
        </div>
      </section>

      <section className="border-t border-zinc-200 bg-white py-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <h2 className="text-2xl font-semibold tracking-tight text-zinc-900">
            {props.workflowTitle}
          </h2>
          <div className="mt-7 grid grid-cols-1 md:grid-cols-3 gap-5">
            {props.workflowSteps.map((step, i) => (
              <div
                key={step.title}
                className="rounded-xl border border-zinc-200 bg-zinc-50/50 p-5"
              >
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-indigo-600 text-xs font-semibold text-white mb-3">
                  {i + 1}
                </span>
                <h3 className="font-semibold text-zinc-900">{step.title}</h3>
                <p className="mt-1.5 text-sm text-zinc-600 leading-relaxed">
                  {step.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
        <div className="rounded-xl border border-zinc-200 bg-white p-6">
          <h2 className="text-xl font-semibold text-zinc-900">
            {props.highlightsTitle}
          </h2>
          <ul className="mt-4 space-y-3">
            {props.highlights.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2.5 text-sm text-zinc-700"
              >
                <Check className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-6">
          <h2 className="text-xl font-semibold text-zinc-900">
            {props.calloutTitle}
          </h2>
          <p className="mt-3 text-sm text-zinc-600 leading-relaxed">
            {props.calloutBody}
          </p>
          <div className="mt-5">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition-colors"
            >
              Start with Starter Free Plan
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      <section className="border-t border-zinc-200 bg-white py-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <h2 className="text-2xl font-semibold tracking-tight text-zinc-900">
            Frequently Asked Questions
          </h2>
          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-5">
            {props.faqs.map((faq) => (
              <div
                key={faq.question}
                className="rounded-xl border border-zinc-200 bg-zinc-50/40 p-5"
              >
                <h3 className="font-semibold text-zinc-900 text-sm">
                  {faq.question}
                </h3>
                <p className="mt-2 text-sm text-zinc-600 leading-relaxed">
                  {faq.answer}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
        <h2 className="text-lg font-semibold text-zinc-900">
          Related Tools &amp; Guides
        </h2>
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
          {props.relatedLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-xl border border-zinc-200 bg-white p-4 hover:border-indigo-300 transition-colors"
            >
              <div className="font-medium text-sm text-zinc-900 flex items-center justify-between">
                <span>{link.label}</span>
                <ArrowRight className="h-3.5 w-3.5 text-indigo-600" />
              </div>
              <p className="mt-1 text-xs text-zinc-600">{link.description}</p>
            </Link>
          ))}
        </div>
      </section>
    </MarketingShell>
  );
}
