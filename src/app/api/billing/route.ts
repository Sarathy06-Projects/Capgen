import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireSessionUser } from "@/lib/auth";
import { getUserEntitlementSummary } from "@/lib/entitlements";
import { PLAN_CATALOG, getPlanEntitlements } from "@/lib/plans";
import {
  isRazorpayConfigured,
  createRazorpayOrder,
  createRazorpaySubscription,
} from "@/lib/razorpay";

function resolvePaymentProvider(): string {
  const configured = process.env.PAYMENT_PROVIDER;
  if (configured && configured !== "none") return configured;
  if (isRazorpayConfigured()) return "razorpay";
  if (process.env.STRIPE_SECRET_KEY) return "stripe";
  return "none";
}

export async function GET() {
  const user = await requireSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const summary = await getUserEntitlementSummary(user.id);
  const paymentProvider = resolvePaymentProvider();

  return NextResponse.json({
    summary,
    plans: Object.values(PLAN_CATALOG),
    paymentProvider,
  });
}

const checkoutSchema = z.object({
  planTier: z.enum(["FREE", "PRO", "AGENCY"]),
});

export async function POST(req: Request) {
  const user = await requireSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = checkoutSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid plan tier" }, { status: 400 });
  }

  const paymentProvider = resolvePaymentProvider();
  const targetTier = parsed.data.planTier;

  // Downgrade to FREE
  if (targetTier === "FREE") {
    const periodEnd = new Date();
    periodEnd.setMonth(periodEnd.getMonth() + 1);

    const subscription = await prisma.subscription.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        planTier: "FREE",
        status: "ACTIVE",
        currentPeriodEnd: periodEnd,
      },
      update: {
        planTier: "FREE",
        status: "ACTIVE",
        cancelAtPeriodEnd: false,
        currentPeriodEnd: periodEnd,
      },
    });
    return NextResponse.json({ subscription });
  }

  // Razorpay Checkout (Subscription if Plan ID is set, else Order)
  if (paymentProvider === "razorpay") {
    if (!isRazorpayConfigured()) {
      return NextResponse.json(
        {
          error:
            "Razorpay is selected, but RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET is missing.",
        },
        { status: 503 }
      );
    }

    try {
      const plan = getPlanEntitlements(targetTier);
      const rzpSub = await createRazorpaySubscription({
        userId: user.id,
        planTier: targetTier,
      });

      if (rzpSub) {
        return NextResponse.json({
          provider: "razorpay",
          mode: "subscription",
          keyId: process.env.RAZORPAY_KEY_ID,
          subscriptionId: rzpSub.id,
          planTier: targetTier,
          planName: plan.name,
          amount: plan.monthlyPriceInrPaise,
          currency: "INR",
          prefill: {
            name: user.name ?? "",
            email: user.email ?? "",
          },
        });
      }

      const order = await createRazorpayOrder({
        userId: user.id,
        planTier: targetTier,
      });

      return NextResponse.json({
        provider: "razorpay",
        mode: "order",
        keyId: process.env.RAZORPAY_KEY_ID,
        orderId: order.id,
        planTier: targetTier,
        planName: plan.name,
        amount: order.amount,
        currency: order.currency,
        prefill: {
          name: user.name ?? "",
          email: user.email ?? "",
        },
      });
    } catch (err) {
      return NextResponse.json(
        {
          error:
            err instanceof Error
              ? err.message
              : "Failed to initialize Razorpay checkout.",
        },
        { status: 502 }
      );
    }
  }

  // Stripe Checkout
  if (paymentProvider === "stripe") {
    const stripeKey = process.env.STRIPE_SECRET_KEY;
    const priceId =
      targetTier === "PRO"
        ? process.env.STRIPE_PRO_PRICE_ID
        : process.env.STRIPE_AGENCY_PRICE_ID;

    if (!stripeKey || !priceId) {
      return NextResponse.json(
        {
          error:
            "Stripe payment provider is selected, but STRIPE_SECRET_KEY or price IDs are not configured.",
        },
        { status: 503 }
      );
    }

    const expectedPlan = getPlanEntitlements(targetTier);
    const stripePriceResponse = await fetch(
      `https://api.stripe.com/v1/prices/${encodeURIComponent(priceId)}`,
      { headers: { Authorization: `Bearer ${stripeKey}` } }
    );
    const stripePrice = await stripePriceResponse.json();
    if (!stripePriceResponse.ok) {
      return NextResponse.json(
        { error: "Could not verify the configured Stripe price." },
        { status: 503 }
      );
    }
    if (
      stripePrice?.active !== true ||
      stripePrice?.currency !== "usd" ||
      stripePrice?.unit_amount !== expectedPlan.monthlyPriceUsd * 100 ||
      stripePrice?.recurring?.interval !== "month" ||
      stripePrice?.recurring?.interval_count !== 1
    ) {
      return NextResponse.json(
        {
          error: `${expectedPlan.name} Stripe price must be active, monthly, and exactly $${expectedPlan.monthlyPriceUsd}. Update the price in Stripe before accepting checkout.`,
        },
        { status: 503 }
      );
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
    const form = new URLSearchParams({
      mode: "subscription",
      "line_items[0][price]": priceId,
      "line_items[0][quantity]": "1",
      success_url: `${appUrl}/billing?checkout=success`,
      cancel_url: `${appUrl}/billing?checkout=cancelled`,
      client_reference_id: user.id,
      customer_email: user.email ?? "",
      "metadata[userId]": user.id,
      "metadata[planTier]": targetTier,
    });

    const stripeRes = await fetch(
      "https://api.stripe.com/v1/checkout/sessions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${stripeKey}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: form.toString(),
      }
    );

    const stripeData = await stripeRes.json();
    if (!stripeRes.ok) {
      return NextResponse.json(
        { error: stripeData?.error?.message ?? "Stripe checkout failed." },
        { status: 502 }
      );
    }

    return NextResponse.json({ checkoutUrl: stripeData.url });
  }

  // Admin-only direct switch when no payment gateway is configured
  if (user.role !== "ADMIN") {
    return NextResponse.json(
      {
        error:
          "Payment gateway is not yet configured. Add RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET to enable plan upgrades.",
      },
      { status: 503 }
    );
  }

  const periodEnd = new Date();
  periodEnd.setMonth(periodEnd.getMonth() + 1);

  const subscription = await prisma.subscription.upsert({
    where: { userId: user.id },
    create: {
      userId: user.id,
      planTier: targetTier,
      status: "ACTIVE",
      currentPeriodEnd: periodEnd,
    },
    update: {
      planTier: targetTier,
      status: "ACTIVE",
      currentPeriodEnd: periodEnd,
    },
  });

  return NextResponse.json({ subscription });
}
