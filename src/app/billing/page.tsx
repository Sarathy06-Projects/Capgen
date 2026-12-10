"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { AppShell } from "@/components/app-shell";
import type { PlanEntitlements } from "@/lib/plans";
import { Check, Loader2, AlertCircle, Sparkles, CheckCircle2 } from "lucide-react";

interface BillingSummary {
  tier: string;
  periodKey: string;
  entitlements: PlanEntitlements;
  usage: {
    transcriptionMinutes: number;
    exportsCount: number;
    storageBytes: number;
    projectCount: number;
  };
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
    };
  }
}

async function loadRazorpayCheckoutScript(): Promise<void> {
  if (typeof window !== "undefined" && window.Razorpay) return;
  await new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-razorpay-checkout="true"]'
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener(
        "error",
        () => reject(new Error("Failed to load Razorpay Checkout")),
        { once: true }
      );
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.dataset.razorpayCheckout = "true";
    script.onload = () => resolve();
    script.onerror = () =>
      reject(new Error("Failed to load Razorpay Checkout."));
    document.head.appendChild(script);
  });
}

export default function BillingPage() {
  const { status: authStatus, update } = useSession();
  const router = useRouter();
  const [summary, setSummary] = useState<BillingSummary | null>(null);
  const [plans, setPlans] = useState<PlanEntitlements[]>([]);
  const [paymentProvider, setPaymentProvider] = useState("none");
  const [loading, setLoading] = useState(true);
  const [upgradingTier, setUpgradingTier] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (authStatus === "unauthenticated") router.replace("/login");
  }, [authStatus, router]);

  const loadBilling = useCallback(async () => {
    try {
      const res = await fetch("/api/billing");
      const data = await res.json();
      if (res.ok) {
        setSummary(data.summary);
        setPlans(data.plans ?? []);
        setPaymentProvider(data.paymentProvider ?? "none");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authStatus === "authenticated") loadBilling();
  }, [authStatus, loadBilling]);

  async function handleSelectPlan(planTier: string) {
    setError(null);
    setSuccessMsg(null);
    setUpgradingTier(planTier);
    try {
      const res = await fetch("/api/billing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planTier }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error ?? "Could not change plan.");
      }

      if (data.provider === "razorpay") {
        await loadRazorpayCheckoutScript();
        if (!window.Razorpay) {
          throw new Error("Razorpay Checkout failed to initialize.");
        }

        const rzp = new window.Razorpay({
          key: data.keyId,
          name: "CapGen AI",
          description: `${data.planName} Monthly Plan`,
          ...(data.mode === "subscription"
            ? { subscription_id: data.subscriptionId }
            : {
                order_id: data.orderId,
                amount: data.amount,
                currency: data.currency,
              }),
          prefill: data.prefill,
          theme: { color: "#4F46E5" },
          handler: async (response: {
            razorpay_payment_id: string;
            razorpay_order_id?: string;
            razorpay_subscription_id?: string;
            razorpay_signature: string;
          }) => {
            try {
              const verifyRes = await fetch("/api/billing/razorpay/verify", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(response),
              });
              const verifyData = await verifyRes.json();
              if (!verifyRes.ok) {
                throw new Error(
                  verifyData.error ?? "Payment verification failed."
                );
              }
              await update();
              await loadBilling();
              setSuccessMsg(`Upgraded to ${data.planName} successfully!`);
            } catch (verifyErr) {
              setError(
                verifyErr instanceof Error
                  ? verifyErr.message
                  : "Payment verification failed."
              );
            }
          },
          modal: {
            ondismiss: () => {
              setUpgradingTier(null);
            },
          },
        });

        rzp.open();
        return;
      }

      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }

      await update();
      await loadBilling();
      setSuccessMsg("Plan updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upgrade failed.");
    } finally {
      setUpgradingTier(null);
    }
  }

  return (
    <AppShell>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
          Plan &amp; Usage
        </h1>
        <p className="mt-1 text-sm text-zinc-600">
          Track monthly transcription minutes, exports, storage, and manage your plan.
        </p>

        {successMsg && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {loading ? (
          <div className="py-16 flex items-center justify-center text-zinc-500">
            <Loader2 className="h-5 w-5 animate-spin mr-2" />
            Loading billing...
          </div>
        ) : (
          <>
            {summary && (
              <div className="mt-6 rounded-xl border border-zinc-200 bg-white p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs uppercase tracking-wider text-zinc-500 font-semibold">
                      Current Period ({summary.periodKey})
                    </span>
                    <h2 className="mt-1 text-lg font-semibold text-zinc-900 flex items-center gap-2">
                      {summary.entitlements.name}
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
                        {summary.tier}
                      </span>
                    </h2>
                  </div>
                  <span className="text-xs text-zinc-500 capitalize">
                    Payment Provider: <strong>{paymentProvider}</strong>
                  </span>
                </div>

                <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-5">
                  <div>
                    <div className="flex justify-between text-xs font-medium text-zinc-700 mb-1.5">
                      <span>Transcription Minutes</span>
                      <span>
                        {summary.usage.transcriptionMinutes.toFixed(1)} /{" "}
                        {summary.entitlements.monthlyTranscriptionMinutes}m
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-zinc-100 overflow-hidden">
                      <div
                        className="h-full bg-indigo-600"
                        style={{
                          width: `${Math.min(
                            100,
                            (summary.usage.transcriptionMinutes /
                              summary.entitlements.monthlyTranscriptionMinutes) *
                              100
                          )}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-medium text-zinc-700 mb-1.5">
                      <span>Video Exports</span>
                      <span>
                        {summary.usage.exportsCount} /{" "}
                        {summary.entitlements.monthlyExports}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-zinc-100 overflow-hidden">
                      <div
                        className="h-full bg-indigo-600"
                        style={{
                          width: `${Math.min(
                            100,
                            (summary.usage.exportsCount /
                              summary.entitlements.monthlyExports) *
                              100
                          )}%`,
                        }}
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-medium text-zinc-700 mb-1.5">
                      <span>Projects</span>
                      <span>
                        {summary.usage.projectCount} /{" "}
                        {summary.entitlements.maxProjects}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-zinc-100 overflow-hidden">
                      <div
                        className="h-full bg-indigo-600"
                        style={{
                          width: `${Math.min(
                            100,
                            (summary.usage.projectCount /
                              summary.entitlements.maxProjects) *
                              100
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-5">
              {plans.map((plan) => {
                const isCurrent = summary?.tier === plan.tier;
                return (
                  <div
                    key={plan.tier}
                    className={`rounded-xl border p-6 bg-white flex flex-col justify-between ${
                      isCurrent
                        ? "border-indigo-600 ring-1 ring-indigo-600"
                        : "border-zinc-200"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <h3 className="font-semibold text-zinc-900">
                          {plan.name}
                        </h3>
                        {plan.tier === "PRO" && (
                          <Sparkles className="h-4 w-4 text-indigo-600" />
                        )}
                      </div>
                      <p className="mt-1 text-xs text-zinc-500">
                        {plan.description}
                      </p>
                      <div className="mt-4 flex items-baseline gap-1.5">
                        <span className="text-3xl font-semibold text-zinc-900">
                          ${plan.monthlyPriceUsd}
                        </span>
                        <span className="text-xs text-zinc-500">/ month</span>
                        {plan.monthlyPriceInrPaise > 0 && (
                          <span className="text-xs text-zinc-400">
                            (₹{Math.round(plan.monthlyPriceInrPaise / 100)})
                          </span>
                        )}
                      </div>

                      <ul className="mt-5 space-y-2">
                        {plan.features.map((f) => (
                          <li
                            key={f}
                            className="flex items-start gap-2 text-xs text-zinc-700"
                          >
                            <Check className="h-3.5 w-3.5 text-indigo-600 shrink-0 mt-0.5" />
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      disabled={isCurrent || upgradingTier === plan.tier}
                      onClick={() => handleSelectPlan(plan.tier)}
                      className={`mt-6 w-full rounded-lg py-2 text-xs font-medium transition-colors cursor-pointer ${
                        isCurrent
                          ? "bg-zinc-100 text-zinc-500 cursor-default"
                          : "bg-indigo-600 text-white hover:bg-indigo-700"
                      }`}
                    >
                      {upgradingTier === plan.tier
                        ? "Opening checkout..."
                        : isCurrent
                          ? "Current Plan"
                          : plan.tier === "FREE"
                            ? "Downgrade to Starter"
                            : `Upgrade to ${plan.name}`}
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
