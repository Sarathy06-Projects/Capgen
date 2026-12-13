import crypto from "node:crypto";
import type { PlanTier } from "@prisma/client";
import { getPlanEntitlements } from "@/lib/plans";

export function isRazorpayConfigured(): boolean {
  return Boolean(
    process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
  );
}

function getRazorpayAuthHeader(): string {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    throw new Error("Razorpay credentials are not configured.");
  }
  return `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}`;
}

function safeCompareHex(a: string, b: string): boolean {
  if (!/^[a-f0-9]+$/i.test(a) || !/^[a-f0-9]+$/i.test(b)) {
    return false;
  }
  const bufA = Buffer.from(a.toLowerCase(), "hex");
  const bufB = Buffer.from(b.toLowerCase(), "hex");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Verifies Razorpay Order Checkout signature: HMAC-SHA256(order_id + "|" + payment_id, key_secret)
 */
export function verifyRazorpayOrderSignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
  secret?: string;
}): boolean {
  const secret = params.secret ?? process.env.RAZORPAY_KEY_SECRET;
  if (!secret || !params.orderId || !params.paymentId || !params.signature) {
    return false;
  }
  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${params.orderId}|${params.paymentId}`)
    .digest("hex");
  return safeCompareHex(expected, params.signature);
}

/**
 * Verifies Razorpay Subscription Checkout signature: HMAC-SHA256(payment_id + "|" + subscription_id, key_secret)
 */
export function verifyRazorpaySubscriptionSignature(params: {
  paymentId: string;
  subscriptionId: string;
  signature: string;
  secret?: string;
}): boolean {
  const secret = params.secret ?? process.env.RAZORPAY_KEY_SECRET;
  if (
    !secret ||
    !params.paymentId ||
    !params.subscriptionId ||
    !params.signature
  ) {
    return false;
  }
  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${params.paymentId}|${params.subscriptionId}`)
    .digest("hex");
  return safeCompareHex(expected, params.signature);
}

/**
 * Verifies Razorpay Webhook `x-razorpay-signature`: HMAC-SHA256(rawBody, webhook_secret)
 */
export function verifyRazorpayWebhookSignature(params: {
  rawBody: string;
  signature: string | null;
  webhookSecret?: string;
}): boolean {
  const secret = params.webhookSecret ?? process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !params.signature) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(params.rawBody, "utf8")
    .digest("hex");
  return safeCompareHex(expected, params.signature);
}

export async function createRazorpayOrder(params: {
  userId: string;
  planTier: Exclude<PlanTier, "FREE">;
}) {
  const plan = getPlanEntitlements(params.planTier);
  const receipt = `capgen_${params.userId.slice(-8)}_${Date.now()}`.slice(0, 40);

  const res = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: getRazorpayAuthHeader(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: plan.monthlyPriceInrPaise,
      currency: "INR",
      receipt,
      notes: {
        userId: params.userId,
        planTier: params.planTier,
      },
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(
      data?.error?.description ?? "Failed to create Razorpay order."
    );
  }
  return data as {
    id: string;
    amount: number;
    currency: string;
    status: string;
  };
}

export async function createRazorpaySubscription(params: {
  userId: string;
  planTier: Exclude<PlanTier, "FREE">;
}) {
  const planId =
    params.planTier === "PRO"
      ? process.env.RAZORPAY_PRO_PLAN_ID
      : process.env.RAZORPAY_AGENCY_PLAN_ID;

  if (!planId) return null;

  const plan = getPlanEntitlements(params.planTier);
  const planResponse = await fetch(
    `https://api.razorpay.com/v1/plans/${encodeURIComponent(planId)}`,
    { headers: { Authorization: getRazorpayAuthHeader() } }
  );
  const configuredPlan = await planResponse.json();
  if (!planResponse.ok) {
    throw new Error("Could not verify the configured Razorpay plan.");
  }
  if (
    configuredPlan?.item?.amount !== plan.monthlyPriceInrPaise ||
    configuredPlan?.item?.currency !== "INR" ||
    configuredPlan?.period !== "monthly" ||
    configuredPlan?.interval !== 1
  ) {
    throw new Error(
      `${plan.name} Razorpay plan must be monthly at ₹${Math.round(plan.monthlyPriceInrPaise / 100)}. Update the plan in Razorpay or remove its plan ID to use the configured order price.`
    );
  }

  const res = await fetch("https://api.razorpay.com/v1/subscriptions", {
    method: "POST",
    headers: {
      Authorization: getRazorpayAuthHeader(),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      plan_id: planId,
      total_count: 120,
      customer_notify: 1,
      notes: {
        userId: params.userId,
        planTier: params.planTier,
      },
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(
      data?.error?.description ?? "Failed to create Razorpay subscription."
    );
  }
  return data as { id: string; status: string };
}

export async function fetchRazorpayOrder(orderId: string) {
  const res = await fetch(
    `https://api.razorpay.com/v1/orders/${encodeURIComponent(orderId)}`,
    {
      headers: { Authorization: getRazorpayAuthHeader() },
    }
  );
  if (!res.ok) {
    throw new Error("Could not fetch Razorpay order for verification.");
  }
  return (await res.json()) as {
    id: string;
    amount: number;
    amount_paid: number;
    currency: string;
    status: string;
    notes?: Record<string, string>;
  };
}

export async function fetchRazorpayPayment(paymentId: string) {
  const res = await fetch(
    `https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`,
    {
      headers: { Authorization: getRazorpayAuthHeader() },
    }
  );
  if (!res.ok) {
    throw new Error("Could not fetch Razorpay payment for verification.");
  }
  return (await res.json()) as {
    id: string;
    amount: number;
    currency: string;
    status: string;
    order_id?: string;
    notes?: Record<string, string>;
  };
}
