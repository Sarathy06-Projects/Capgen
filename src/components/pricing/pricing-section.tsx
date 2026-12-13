"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight, Calculator, Check } from "lucide-react";
import type { PlanEntitlements } from "@/lib/plans";

export type PricingCurrency = "USD" | "INR";
const currencyChangeEvent = "capgen-pricing-currency-change";

function detectCurrencyFromLocale(): PricingCurrency {
  const locale =
    typeof navigator !== "undefined"
      ? navigator.languages?.[0] || navigator.language
      : "en-US";
  const region = locale.match(/[-_]([a-z]{2})$/i)?.[1]?.toUpperCase();
  return region === "IN" ? "INR" : "USD";
}

export function formatPlanPrice(
  plan: PlanEntitlements,
  currency: PricingCurrency
): string {
  const amount =
    currency === "INR"
      ? plan.monthlyPriceInrPaise / 100
      : plan.monthlyPriceUsd;

  return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function usePricingCurrency() {
  const currency = useSyncExternalStore(
    (onChange) => {
      window.addEventListener(currencyChangeEvent, onChange);
      window.addEventListener("storage", onChange);
      return () => {
        window.removeEventListener(currencyChangeEvent, onChange);
        window.removeEventListener("storage", onChange);
      };
    },
    () => {
      try {
        const saved = window.localStorage.getItem("capgen-pricing-currency");
        if (saved === "USD" || saved === "INR") return saved;
      } catch {
        // Use the browser locale when local storage is unavailable.
      }
      return detectCurrencyFromLocale();
    },
    () => "USD"
  );

  function chooseCurrency(next: PricingCurrency) {
    try {
      window.localStorage.setItem("capgen-pricing-currency", next);
    } catch {
      // Keep the current selection for this visit if storage is unavailable.
    }
    window.dispatchEvent(new Event(currencyChangeEvent));
  }

  return { currency: currency as PricingCurrency, chooseCurrency };
}

export function PricingSection({
  plans,
}: {
  plans: PlanEntitlements[];
}) {
  const { currency, chooseCurrency } = usePricingCurrency();
  const [videosPerMonth, setVideosPerMonth] = useState(12);
  const [minutesPerVideo, setMinutesPerVideo] = useState(2);

  const estimatedMinutes = videosPerMonth * minutesPerVideo;
  const recommendedPlan = useMemo(
    () =>
      plans.find(
        (plan) =>
          estimatedMinutes <= plan.monthlyTranscriptionMinutes &&
          videosPerMonth <= plan.monthlyExports &&
          minutesPerVideo * 60 <= plan.maxVideoDurationSeconds
      ) ?? null,
    [estimatedMinutes, minutesPerVideo, plans, videosPerMonth]
  );

  return (
    <section id="pricing" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-indigo-600">Plans</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight text-zinc-900 sm:text-4xl">
            Start free. Pick a plan when you need more.
          </h2>
          <p className="mt-4 text-base leading-7 text-zinc-600">
            Compare monthly transcription, export, and resolution limits. Choose USD or INR; we preselect INR for an India browser locale and USD elsewhere.
          </p>
        </div>
        <label className="flex items-center gap-2 text-xs font-medium text-zinc-600">
          Display currency
          <select
            value={currency}
            onChange={(event) => chooseCurrency(event.target.value as PricingCurrency)}
            className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
            aria-label="Display currency"
          >
            <option value="USD">USD · US Dollar</option>
            <option value="INR">INR · Indian Rupee</option>
          </select>
        </label>
      </div>

      <div className="mt-9 grid gap-5 md:grid-cols-3">
        {plans.map((plan) => (
          <article
            key={plan.tier}
            className={`relative flex flex-col rounded-2xl border p-6 ${
              plan.tier === "PRO"
                ? "border-indigo-600 bg-white shadow-lg shadow-indigo-950/5 ring-1 ring-indigo-600"
                : "border-zinc-200 bg-white"
            }`}
          >
            {plan.tier === "PRO" && (
              <span className="absolute right-5 top-5 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700">
                Recommended
              </span>
            )}
            <div>
              <h3 className="text-lg font-semibold text-zinc-900">{plan.name}</h3>
              <p className="mt-1 min-h-10 pr-16 text-sm leading-5 text-zinc-600">{plan.description}</p>
              <p className="mt-5 flex items-baseline gap-1">
                <span className="text-4xl font-semibold tracking-tight text-zinc-900">
                  {formatPlanPrice(plan, currency)}
                </span>
                <span className="text-sm text-zinc-500">/ month</span>
              </p>
              <ul className="mt-6 space-y-3">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2.5 text-sm text-zinc-700">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </div>
            <Link
              href="/register"
              className={`mt-7 inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${
                plan.tier === "PRO"
                  ? "bg-indigo-600 text-white hover:bg-indigo-700"
                  : "border border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50"
              }`}
            >
              {plan.monthlyPriceUsd === 0 ? "Create a free account" : `Choose ${plan.name}`}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </article>
        ))}
      </div>

      <div className="mt-8 overflow-hidden rounded-2xl border border-indigo-100 bg-[linear-gradient(120deg,#f5f3ff,#ffffff_60%,#eef2ff)]">
        <div className="grid gap-7 p-6 sm:p-8 lg:grid-cols-[1fr_0.9fr] lg:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-indigo-700 shadow-sm ring-1 ring-indigo-100">
              <Calculator className="h-3.5 w-3.5" />
              Monthly plan calculator
            </div>
            <h3 className="mt-4 text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl">
              Estimate what your videos need.
            </h3>
            <p className="mt-2 max-w-xl text-sm leading-6 text-zinc-600">
              Enter your monthly video volume and average length. The estimate assumes one MP4 export per video.
            </p>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="text-xs font-medium text-zinc-700">
                Videos per month
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={videosPerMonth}
                  onChange={(event) => setVideosPerMonth(Math.max(1, Number(event.target.value) || 1))}
                  className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
                />
              </label>
              <label className="text-xs font-medium text-zinc-700">
                Average video length (minutes)
                <input
                  type="number"
                  min={0.25}
                  max={120}
                  step={0.25}
                  value={minutesPerVideo}
                  onChange={(event) => setMinutesPerVideo(Math.max(0.25, Number(event.target.value) || 0.25))}
                  className="mt-1.5 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
                />
              </label>
            </div>
          </div>

          <div className="rounded-xl border border-white bg-white/90 p-5 shadow-sm sm:p-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Estimated monthly usage</p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-zinc-50 p-3.5">
                <p className="text-2xl font-semibold tracking-tight text-zinc-900">{Number(estimatedMinutes.toFixed(1))}</p>
                <p className="mt-0.5 text-xs text-zinc-500">transcription minutes</p>
              </div>
              <div className="rounded-lg bg-zinc-50 p-3.5">
                <p className="text-2xl font-semibold tracking-tight text-zinc-900">{videosPerMonth}</p>
                <p className="mt-0.5 text-xs text-zinc-500">video exports</p>
              </div>
            </div>
            <div className="mt-4 border-t border-zinc-100 pt-4">
              {recommendedPlan ? (
                <>
                  <p className="text-xs text-zinc-500">A plan that fits this estimate</p>
                  <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-lg font-semibold text-zinc-900">{recommendedPlan.name}</span>
                    <span className="text-sm font-semibold text-indigo-700">{formatPlanPrice(recommendedPlan, currency)} / month</span>
                  </div>
                  <p className="mt-2 text-xs leading-5 text-zinc-500">
                    Includes {recommendedPlan.monthlyTranscriptionMinutes} transcription minutes and {recommendedPlan.monthlyExports} video exports per month.
                  </p>
                </>
              ) : (
                <p className="text-sm font-medium leading-6 text-zinc-700">
                  This estimate is above the listed monthly plan limits. Reduce volume or video length to compare plans.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      <p className="mt-4 text-center text-xs text-zinc-500">
        Monthly limits apply. Localized prices are display prices; checkout currency depends on the configured payment provider.
      </p>
    </section>
  );
}
