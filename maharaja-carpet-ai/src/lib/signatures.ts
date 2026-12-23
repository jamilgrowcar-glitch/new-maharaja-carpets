import { createHmac, timingSafeEqual } from "node:crypto";

/** Payment signature helpers (pure, no secrets stored here). */

export function hmacHex(message: string, secret: string) {
  return createHmac("sha256", secret).update(message).digest("hex");
}

/** Constant-time comparison of two hex signatures. */
export function signaturesMatch(expectedHex: string, givenHex: string) {
  if (!/^[0-9a-f]+$/i.test(givenHex) || givenHex.length !== expectedHex.length) return false;
  return timingSafeEqual(Buffer.from(expectedHex, "hex"), Buffer.from(givenHex, "hex"));
}

/** Constant-time check of the secret in a private link. Never throws, whatever the visitor typed. */
export function sameToken(expected: string, given: string | null | undefined) {
  const a = Buffer.from(expected);
  const b = Buffer.from(given ?? "");
  return a.length > 0 && a.length === b.length && timingSafeEqual(a, b);
}

/** Razorpay Checkout signature: HMAC-SHA256 of "order_id|payment_id" with the key secret. */
export function verifyCheckoutSignature(providerOrderId: string, providerPaymentId: string, signature: string, secret: string) {
  return signaturesMatch(hmacHex(`${providerOrderId}|${providerPaymentId}`, secret), signature);
}
