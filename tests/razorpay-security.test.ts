import crypto from "node:crypto";
import { describe, it, expect } from "vitest";
import {
  verifyRazorpayOrderSignature,
  verifyRazorpaySubscriptionSignature,
  verifyRazorpayWebhookSignature,
} from "../src/lib/razorpay";
import { getPlanEntitlements } from "../src/lib/plans";

describe("Razorpay Cryptographic Verification", () => {
  const secret = "test_razorpay_secret_123456";

  it("verifies valid order signature and rejects tampered signatures", () => {
    const orderId = "order_P9x12345";
    const paymentId = "pay_P9x67890";
    const validSig = crypto
      .createHmac("sha256", secret)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");

    expect(
      verifyRazorpayOrderSignature({
        orderId,
        paymentId,
        signature: validSig,
        secret,
      })
    ).toBe(true);

    expect(
      verifyRazorpayOrderSignature({
        orderId,
        paymentId: "pay_tampered",
        signature: validSig,
        secret,
      })
    ).toBe(false);

    expect(
      verifyRazorpayOrderSignature({
        orderId,
        paymentId,
        signature: "not-hex!",
        secret,
      })
    ).toBe(false);
  });

  it("verifies valid subscription signature", () => {
    const paymentId = "pay_sub_123";
    const subscriptionId = "sub_abc_456";
    const validSig = crypto
      .createHmac("sha256", secret)
      .update(`${paymentId}|${subscriptionId}`)
      .digest("hex");

    expect(
      verifyRazorpaySubscriptionSignature({
        paymentId,
        subscriptionId,
        signature: validSig,
        secret,
      })
    ).toBe(true);

    expect(
      verifyRazorpaySubscriptionSignature({
        paymentId,
        subscriptionId: "sub_wrong",
        signature: validSig,
        secret,
      })
    ).toBe(false);
  });

  it("verifies webhook HMAC-SHA256 signature on raw body", () => {
    const rawBody = JSON.stringify({ event: "payment.captured", payload: {} });
    const webhookSecret = "whsec_razorpay_test";
    const validSig = crypto
      .createHmac("sha256", webhookSecret)
      .update(rawBody, "utf8")
      .digest("hex");

    expect(
      verifyRazorpayWebhookSignature({
        rawBody,
        signature: validSig,
        webhookSecret,
      })
    ).toBe(true);

    expect(
      verifyRazorpayWebhookSignature({
        rawBody: rawBody + " ",
        signature: validSig,
        webhookSecret,
      })
    ).toBe(false);
  });

  it("defines authoritative server-side INR paise pricing for paid plans", () => {
    expect(getPlanEntitlements("FREE").monthlyPriceInrPaise).toBe(0);
    expect(getPlanEntitlements("PRO").monthlyPriceInrPaise).toBeGreaterThan(0);
    expect(getPlanEntitlements("AGENCY").monthlyPriceInrPaise).toBeGreaterThan(
      getPlanEntitlements("PRO").monthlyPriceInrPaise
    );
  });
});
