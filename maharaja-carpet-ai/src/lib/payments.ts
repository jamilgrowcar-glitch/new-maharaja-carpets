import "server-only";
import { randomBytes } from "node:crypto";
import Razorpay from "razorpay";

/**
 * Payment gateways.
 *
 * - Razorpay: used when RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are set in .env.
 *   Test keys (rzp_test_…) take no real money. Live keys (rzp_live_…) are refused
 *   unless ALLOW_LIVE_PAYMENTS="true" is also set, so the site cannot go live by accident.
 * - Test gateway: a built-in stand-in for local development when no Razorpay keys are set.
 *   It follows the same steps (gateway order → signed payment → server-side check).
 *   It is never available on the live site (NODE_ENV=production).
 *
 * An order is only marked paid after the server has checked the payment itself.
 */

export type PaymentMode =
  | { provider: "razorpay"; isTest: boolean; keyId: string }
  | { provider: "test_gateway"; isTest: true }
  | { provider: "none"; reason: string };

export function paymentMode(): PaymentMode {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const secret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (keyId && secret) {
    const live = keyId.startsWith("rzp_live_");
    if (live && process.env.ALLOW_LIVE_PAYMENTS !== "true") {
      return { provider: "none", reason: "Live Razorpay keys are set, but live payments have not been switched on." };
    }
    return { provider: "razorpay", isTest: !live, keyId };
  }
  if (process.env.NODE_ENV !== "production") return { provider: "test_gateway", isTest: true };
  return { provider: "none", reason: "Online payment is not set up yet." };
}

let client: Razorpay | null = null;
export function razorpay() {
  const key_id = process.env.RAZORPAY_KEY_ID?.trim();
  const key_secret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!key_id || !key_secret) throw new Error("Razorpay keys are not set");
  return (client ??= new Razorpay({ key_id, key_secret }));
}

const g = globalThis as unknown as { __testGatewaySecret?: string };
/** Secret the test gateway signs with. Random per server start unless TEST_GATEWAY_SECRET is set. */
export function testGatewaySecret() {
  return process.env.TEST_GATEWAY_SECRET || (g.__testGatewaySecret ??= randomBytes(32).toString("hex"));
}

export { hmacHex, signaturesMatch, verifyCheckoutSignature } from "./signatures";

/** Creates the order at the gateway and returns its id. */
export async function createGatewayOrder(mode: PaymentMode, amountPaise: number, receipt: string) {
  if (mode.provider === "razorpay") {
    const o = await razorpay().orders.create({ amount: amountPaise, currency: "INR", receipt, payment_capture: true, notes: { order: receipt } });
    return o.id;
  }
  if (mode.provider === "test_gateway") return `tg_order_${randomBytes(10).toString("base64url")}`;
  throw new Error(mode.reason);
}
