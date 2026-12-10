import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireSessionUser } from "@/lib/auth";
import { getUserEntitlementSummary } from "@/lib/entitlements";
import { PLAN_CATALOG } from "@/lib/plans";

export async function GET() {
  const user = await requireSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const summary = await getUserEntitlementSummary(user.id);
  const paymentProvider = process.env.PAYMENT_PROVIDER ?? "none";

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

  const paymentProvider = process.env.PAYMENT_PROVIDER ?? "none";
  const targetTier = parsed.data.planTier;

  if (paymentProvider === "stripe") {
    const stripeKey = process.env.STRIPE_SECRET_KEY;
    const priceId =
      targetTier === "PRO"
        ? process.env.STRIPE_PRO_PRICE_ID
        : targetTier === "AGENCY"
          ? process.env.STRIPE_AGENCY_PRICE_ID
          : null;

    if (!stripeKey || (targetTier !== "FREE" && !priceId)) {
      return NextResponse.json(
        {
          error:
            "Stripe payment provider is selected, but STRIPE_SECRET_KEY or price IDs are not configured.",
        },
        { status: 503 }
      );
    }

    // Create Stripe Checkout Session via REST API (no extra SDK dependency required)
    if (targetTier !== "FREE" && priceId) {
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
  }

  // If PAYMENT_PROVIDER="none" (pre-billing setup), only allow admins to switch plans directly;
  // ordinary users see a clear message that payment provider configuration is required.
  if (targetTier !== "FREE" && user.role !== "ADMIN") {
    return NextResponse.json(
      {
        error:
          "Payment gateway is not yet configured. Ask the workspace administrator to configure Stripe credentials.",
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
