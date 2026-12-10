import { NextResponse } from "next/server";
import { z } from "zod";
import type { PlanTier } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireSessionUser } from "@/lib/auth";
import { getPlanEntitlements } from "@/lib/plans";
import {
  verifyRazorpayOrderSignature,
  verifyRazorpaySubscriptionSignature,
  fetchRazorpayOrder,
  fetchRazorpayPayment,
} from "@/lib/razorpay";

const verifySchema = z.object({
  razorpay_payment_id: z.string().min(4).max(120),
  razorpay_order_id: z.string().min(4).max(120).optional(),
  razorpay_subscription_id: z.string().min(4).max(120).optional(),
  razorpay_signature: z.string().min(16).max(256),
});

export async function POST(req: Request) {
  const user = await requireSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = verifySchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid Razorpay verification payload." },
      { status: 400 }
    );
  }

  const {
    razorpay_payment_id,
    razorpay_order_id,
    razorpay_subscription_id,
    razorpay_signature,
  } = parsed.data;

  try {
    let planTier: PlanTier = "PRO";
    let providerSubId: string | null = null;

    if (razorpay_order_id) {
      const sigOk = verifyRazorpayOrderSignature({
        orderId: razorpay_order_id,
        paymentId: razorpay_payment_id,
        signature: razorpay_signature,
      });
      if (!sigOk) {
        return NextResponse.json(
          { error: "Invalid payment signature." },
          { status: 400 }
        );
      }

      const [order, payment] = await Promise.all([
        fetchRazorpayOrder(razorpay_order_id),
        fetchRazorpayPayment(razorpay_payment_id),
      ]);

      if (order.notes?.userId !== user.id) {
        return NextResponse.json(
          { error: "Order ownership mismatch." },
          { status: 403 }
        );
      }

      const noteTier = order.notes?.planTier as PlanTier | undefined;
      if (noteTier !== "PRO" && noteTier !== "AGENCY") {
        return NextResponse.json(
          { error: "Invalid plan tier on order." },
          { status: 400 }
        );
      }

      const expectedAmount = getPlanEntitlements(noteTier).monthlyPriceInrPaise;
      if (order.amount !== expectedAmount || payment.amount !== expectedAmount) {
        return NextResponse.json(
          { error: "Payment amount does not match plan price." },
          { status: 400 }
        );
      }

      if (
        payment.status !== "captured" &&
        payment.status !== "authorized" &&
        order.status !== "paid"
      ) {
        return NextResponse.json(
          { error: `Payment is not completed (status: ${payment.status}).` },
          { status: 400 }
        );
      }

      planTier = noteTier;
      providerSubId = razorpay_order_id;
    } else if (razorpay_subscription_id) {
      const sigOk = verifyRazorpaySubscriptionSignature({
        paymentId: razorpay_payment_id,
        subscriptionId: razorpay_subscription_id,
        signature: razorpay_signature,
      });
      if (!sigOk) {
        return NextResponse.json(
          { error: "Invalid subscription signature." },
          { status: 400 }
        );
      }

      const payment = await fetchRazorpayPayment(razorpay_payment_id);
      if (payment.notes?.userId && payment.notes.userId !== user.id) {
        return NextResponse.json(
          { error: "Subscription ownership mismatch." },
          { status: 403 }
        );
      }

      const noteTier = payment.notes?.planTier as PlanTier | undefined;
      planTier = noteTier === "AGENCY" ? "AGENCY" : "PRO";
      providerSubId = razorpay_subscription_id;
    } else {
      return NextResponse.json(
        { error: "Missing order_id or subscription_id." },
        { status: 400 }
      );
    }

    const periodEnd = new Date();
    periodEnd.setMonth(periodEnd.getMonth() + 1);

    const subscription = await prisma.subscription.upsert({
      where: { userId: user.id },
      create: {
        userId: user.id,
        planTier,
        status: "ACTIVE",
        provider: "razorpay",
        providerCustomerId: razorpay_payment_id,
        providerSubscriptionId: providerSubId,
        currentPeriodEnd: periodEnd,
      },
      update: {
        planTier,
        status: "ACTIVE",
        provider: "razorpay",
        providerCustomerId: razorpay_payment_id,
        providerSubscriptionId: providerSubId,
        cancelAtPeriodEnd: false,
        currentPeriodEnd: periodEnd,
      },
    });

    return NextResponse.json({ verified: true, subscription });
  } catch (err) {
    console.error("[razorpay/verify] error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Payment verification failed.",
      },
      { status: 500 }
    );
  }
}
