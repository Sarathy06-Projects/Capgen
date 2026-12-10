import { NextResponse } from "next/server";
import type { PlanTier } from "@prisma/client";
import { prisma } from "@/lib/db";
import { verifyRazorpayWebhookSignature } from "@/lib/razorpay";

export async function POST(req: Request) {
  if (!process.env.RAZORPAY_WEBHOOK_SECRET) {
    return NextResponse.json(
      { error: "Razorpay webhook secret is not configured." },
      { status: 503 }
    );
  }

  const rawBody = await req.text();
  const signature = req.headers.get("x-razorpay-signature");

  if (!verifyRazorpayWebhookSignature({ rawBody, signature })) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    const event = JSON.parse(rawBody);
    const eventType: string = event.event ?? "";

    if (
      eventType === "payment.captured" ||
      eventType === "order.paid" ||
      eventType === "subscription.activated" ||
      eventType === "subscription.charged"
    ) {
      const paymentEntity = event.payload?.payment?.entity;
      const subEntity = event.payload?.subscription?.entity;
      const orderEntity = event.payload?.order?.entity;

      const notes =
        subEntity?.notes ?? orderEntity?.notes ?? paymentEntity?.notes ?? {};
      const userId = notes.userId as string | undefined;
      const planTier = (notes.planTier as PlanTier | undefined) ?? "PRO";

      if (userId && (planTier === "PRO" || planTier === "AGENCY")) {
        const periodEnd = new Date();
        periodEnd.setMonth(periodEnd.getMonth() + 1);

        await prisma.subscription.upsert({
          where: { userId },
          create: {
            userId,
            planTier,
            status: "ACTIVE",
            provider: "razorpay",
            providerCustomerId: paymentEntity?.id ?? null,
            providerSubscriptionId: subEntity?.id ?? orderEntity?.id ?? null,
            currentPeriodEnd: periodEnd,
          },
          update: {
            planTier,
            status: "ACTIVE",
            provider: "razorpay",
            providerCustomerId: paymentEntity?.id ?? null,
            providerSubscriptionId: subEntity?.id ?? orderEntity?.id ?? null,
            cancelAtPeriodEnd: false,
            currentPeriodEnd: periodEnd,
          },
        });
      }
    } else if (
      eventType === "subscription.cancelled" ||
      eventType === "subscription.halted"
    ) {
      const subEntity = event.payload?.subscription?.entity;
      if (subEntity?.id) {
        await prisma.subscription.updateMany({
          where: { providerSubscriptionId: subEntity.id },
          data: {
            status: eventType === "subscription.cancelled" ? "CANCELED" : "PAST_DUE",
            planTier: "FREE",
          },
        });
      }
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("[razorpay webhook] error:", err);
    return NextResponse.json({ error: "Webhook error" }, { status: 500 });
  }
}
