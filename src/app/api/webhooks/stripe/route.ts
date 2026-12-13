import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import type { PlanTier } from "@prisma/client";

function verifyStripeSignature(
  payload: string,
  sigHeader: string | null,
  secret: string
): boolean {
  if (!sigHeader) return false;
  const parts = Object.fromEntries(
    sigHeader.split(",").map((kv) => {
      const [k, v] = kv.split("=");
      return [k?.trim(), v?.trim()];
    })
  );

  const timestamp = parts.t;
  const signature = parts.v1;
  if (!timestamp || !signature) return false;

  // Reject signatures older than 5 minutes
  const ageSeconds = Math.floor(Date.now() / 1000) - Number(timestamp);
  if (!Number.isFinite(ageSeconds) || ageSeconds > 300) return false;

  const signedPayload = `${timestamp}.${payload}`;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(signedPayload, "utf8")
    .digest("hex");

  const sigBuf = Buffer.from(signature, "hex");
  const expBuf = Buffer.from(expected, "hex");
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "Stripe webhook secret is not configured." },
      { status: 503 }
    );
  }

  const rawBody = await req.text();
  const sig = req.headers.get("stripe-signature");

  if (!verifyStripeSignature(rawBody, sig, secret)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  try {
    const event = JSON.parse(rawBody);

    if (event.type === "checkout.session.completed") {
      const session = event.data?.object;
      const userId = session?.metadata?.userId || session?.client_reference_id;
      const planTier = (session?.metadata?.planTier as PlanTier) || "PRO";

      if (userId) {
        const periodEnd = new Date();
        periodEnd.setMonth(periodEnd.getMonth() + 1);

        await prisma.subscription.upsert({
          where: { userId },
          create: {
            userId,
            planTier,
            status: "ACTIVE",
            provider: "stripe",
            providerCustomerId: session.customer ?? null,
            providerSubscriptionId: session.subscription ?? null,
            currentPeriodEnd: periodEnd,
          },
          update: {
            planTier,
            status: "ACTIVE",
            provider: "stripe",
            providerCustomerId: session.customer ?? null,
            providerSubscriptionId: session.subscription ?? null,
            currentPeriodEnd: periodEnd,
          },
        });
      }
    } else if (event.type === "customer.subscription.deleted") {
      const sub = event.data?.object;
      if (sub?.id) {
        await prisma.subscription.updateMany({
          where: { providerSubscriptionId: sub.id },
          data: { status: "CANCELED", planTier: "FREE" },
        });
      }
    } else if (event.type === "customer.subscription.updated") {
      const sub = event.data?.object;
      if (sub?.id) {
        const status =
          sub.status === "active"
            ? "ACTIVE"
            : sub.status === "trialing"
              ? "TRIALING"
              : sub.status === "canceled"
                ? "CANCELED"
                : "PAST_DUE";
        const periodEndSeconds =
          sub.current_period_end ??
          sub.items?.data?.[0]?.current_period_end;
        const currentPeriodEnd = Number.isFinite(periodEndSeconds)
          ? new Date(periodEndSeconds * 1000)
          : undefined;
        await prisma.subscription.updateMany({
          where: { providerSubscriptionId: sub.id },
          data: {
            status,
            ...(currentPeriodEnd ? { currentPeriodEnd } : {}),
            ...(status === "ACTIVE" || status === "TRIALING"
              ? {}
              : { planTier: "FREE" }),
          },
        });
      }
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("[stripe webhook] error:", err);
    return NextResponse.json({ error: "Webhook error" }, { status: 500 });
  }
}
