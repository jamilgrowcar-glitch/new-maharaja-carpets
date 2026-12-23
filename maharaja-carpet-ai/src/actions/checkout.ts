"use server";

import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requestMeta, takeTurn } from "@/lib/auth";
import { getCartId } from "@/lib/cart";
import { getCurrentCustomer } from "@/lib/customer-auth";
import { addressFromForm, addressSchema, fieldErrorsOf, type AddressInput } from "@/lib/address";
import { normaliseMobile } from "@/lib/india";
import { canViewOrder, CheckoutError, markOrderPaid, markPaymentFailed, placeOrder, startPayment, TotalChangedError } from "@/lib/orders";
import { hmacHex, paymentMode, razorpay, testGatewaySecret, verifyCheckoutSignature } from "@/lib/payments";

export type CheckoutState = { message?: string; fieldErrors?: Record<string, string> } | null;

const contactSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email address").max(200),
  phone: z.string().trim().transform((v, ctx) => {
    const m = normaliseMobile(v);
    if (!m) ctx.addIssue({ code: "custom", message: "Enter a 10-digit Indian mobile number" });
    return m ?? "";
  }),
});

const orderLink = (number: string, token: string, extra = "") => `/order/${number}?t=${token}${extra}`;

/** "Place order": checks everything on the server, holds the stock and opens the payment page. */
export async function placeOrderAction(_prev: CheckoutState, fd: FormData): Promise<CheckoutState> {
  const customer = await getCurrentCustomer();
  // Contact fields are prefixed so they don't clash with the delivery address's name and phone.
  const contact = contactSchema.safeParse({ name: fd.get("contactName") ?? "", email: customer?.email ?? fd.get("contactEmail") ?? "", phone: fd.get("contactPhone") ?? "" });
  const errors: Record<string, string> = {};
  if (!contact.success) {
    for (const [k, v] of Object.entries(fieldErrorsOf(contact.error))) errors[`contact${k[0].toUpperCase()}${k.slice(1)}`] = v;
  }

  let address: AddressInput | null = null;
  const savedId = Number(fd.get("savedAddressId")) || null;
  if (customer && savedId) {
    const saved = await db.address.findFirst({ where: { id: savedId, userId: customer.id } });
    if (!saved) return { message: "That saved address was not found. Please choose another." };
    const parsed = addressSchema.safeParse(saved);
    if (!parsed.success) return { message: "That saved address is incomplete. Please edit it or enter a new one." };
    address = parsed.data;
  } else {
    const parsed = addressSchema.safeParse(addressFromForm(fd));
    if (parsed.success) address = parsed.data;
    else Object.assign(errors, fieldErrorsOf(parsed.error));
  }
  const note = String(fd.get("note") ?? "").trim().slice(0, 500);
  if (!contact.success || !address) return { message: "Please correct the highlighted fields.", fieldErrors: errors };

  const cartId = await getCartId(false);
  if (!cartId) return { message: "Your cart is empty." };

  // Every unpaid order holds stock for a while, so one connection can't place an endless number.
  const turn = await takeTurn("order", (await requestMeta()).ip);
  if (!turn) return { message: "Too many orders from this connection in the last hour. Please call or message us and we will help you." };

  let order;
  try {
    const seen = String(fd.get("expectedTotal") ?? "");
    order = await placeOrder({ cartId, userId: customer?.id ?? null, contact: contact.data, address, note, expectedTotal: /^\d{1,12}$/.test(seen) ? Number(seen) : undefined });
  } catch (e) {
    await turn.giveBack();
    if (e instanceof TotalChangedError) revalidatePath("/checkout"); // shows the new total next to the message
    if (e instanceof CheckoutError) return { message: e.message };
    throw e;
  }

  if (customer && !savedId && fd.get("saveAddress") === "on") {
    const count = await db.address.count({ where: { userId: customer.id } });
    if (count < 10) await db.address.create({ data: { ...address, userId: customer.id, isDefault: count === 0 } });
  }
  revalidatePath("/", "layout");
  redirect(`/checkout/pay/${order.number}?t=${order.accessToken}`);
}

/** These actions are called with plain values, not a form, so what really arrived is checked here. */
const text = z.string().min(1).max(300);
const paymentRef = z.object({ number: text, token: z.string().max(300), orderId: text });
const paymentResult = paymentRef.extend({ paymentId: text, signature: text });

async function loadPayableOrder(number: string, token: string) {
  const order = await db.order.findUnique({ where: { number } });
  const customer = await getCurrentCustomer();
  if (!order || !canViewOrder(order, { customerId: customer?.id, token })) throw new CheckoutError("Order not found.");
  return order;
}

export type PayStart = { ok: true; keyId: string; providerOrderId: string; amount: number } | { ok: false; message: string; redirectTo?: string };

/** Razorpay: opens (or reuses) a payment attempt and returns what Razorpay Checkout needs. */
export async function beginRazorpayPaymentAction(number: string, token: string): Promise<PayStart> {
  if (!text.safeParse(number).success || typeof token !== "string") return { ok: false, message: "Order not found." };
  try {
    const mode = paymentMode();
    if (mode.provider !== "razorpay") return { ok: false, message: "Razorpay is not set up on this site." };
    const order = await loadPayableOrder(number, token);
    if (order.paymentStatus === "paid") return { ok: false, message: "This order is already paid.", redirectTo: orderLink(order.number, order.accessToken) };
    if (order.status !== "pending_payment") return { ok: false, message: "This order is no longer waiting for payment." };
    const pay = await startPayment(order.id);
    return { ok: true, keyId: mode.keyId, providerOrderId: pay.providerOrderId, amount: pay.amountPaise };
  } catch (e) {
    if (e instanceof CheckoutError) return { ok: false, message: e.message };
    console.error(e);
    return { ok: false, message: "We could not start the payment. Nothing has been charged. Please try again." };
  }
}

/**
 * Razorpay Checkout calls this after the customer pays. The browser's word is not enough:
 * the signature is checked with our secret key, then the payment is fetched from Razorpay
 * to confirm the amount and that it was captured.
 */
export async function confirmRazorpayPaymentAction(input: { number: string; token: string; orderId: string; paymentId: string; signature: string }): Promise<{ ok: boolean; message: string; redirectTo?: string }> {
  const secret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!secret) return { ok: false, message: "Razorpay is not set up on this site." };
  if (!paymentResult.safeParse(input).success) return { ok: false, message: "Payment not recognised." };
  const pay = await db.payment.findUnique({ where: { providerOrderId: input.orderId }, include: { order: true } });
  const customer = await getCurrentCustomer();
  if (!pay || pay.order.number !== input.number || !canViewOrder(pay.order, { customerId: customer?.id, token: input.token })) {
    return { ok: false, message: "Payment not recognised." };
  }
  const done = { ok: true, message: "Payment received.", redirectTo: orderLink(pay.order.number, pay.order.accessToken, "&paid=1") };
  if (pay.status === "paid") return done;

  const pending = "We could not confirm this payment yet. If money was taken from your account, it will be confirmed automatically within a few minutes, or refunded. Please contact us if you need help.";
  if (!verifyCheckoutSignature(input.orderId, input.paymentId, input.signature, secret)) {
    console.warn(`Payment signature check failed for ${input.orderId}`);
    return { ok: false, message: pending };
  }
  try {
    let p = await razorpay().payments.fetch(input.paymentId);
    if (p.order_id !== input.orderId || Number(p.amount) !== pay.amountPaise || p.currency !== "INR") {
      console.warn(`Payment ${input.paymentId} does not match order ${input.orderId}`);
      return { ok: false, message: pending };
    }
    if (p.status === "authorized") p = await razorpay().payments.capture(p.id, pay.amountPaise, "INR");
    if (p.status !== "captured") return { ok: false, message: pending };
    await markOrderPaid(pay.id, { providerPaymentId: p.id, method: String(p.method ?? ""), via: "signature" });
  } catch (e) {
    console.error("Razorpay check failed:", e);
    return { ok: false, message: pending };
  }
  revalidatePath("/", "layout");
  return done;
}

/** Razorpay reported a failed attempt (card declined etc.). Recorded for the order timeline only. */
export async function reportRazorpayFailureAction(input: { number: string; token: string; orderId: string; reason: string }) {
  if (!paymentRef.safeParse(input).success) return;
  const pay = await db.payment.findUnique({ where: { providerOrderId: input.orderId }, include: { order: true } });
  const customer = await getCurrentCustomer();
  if (!pay || pay.order.number !== input.number || !canViewOrder(pay.order, { customerId: customer?.id, token: input.token })) return;
  await markPaymentFailed(pay.id, input.reason || "Payment failed");
}

/**
 * Built-in TEST gateway (development only, when no Razorpay keys are set).
 * It plays the part of the gateway: it signs a successful payment with its secret,
 * and the shop then checks that signature exactly as it checks Razorpay's.
 */
export async function testGatewayPayAction(_prev: CheckoutState, fd: FormData): Promise<CheckoutState> {
  if (paymentMode().provider !== "test_gateway") return { message: "The test gateway is not available on this site." };
  const number = String(fd.get("number") ?? "");
  const token = String(fd.get("t") ?? "");
  const outcome = fd.get("outcome") === "fail" ? "fail" : "success";
  let order;
  try {
    order = await loadPayableOrder(number, token);
  } catch {
    return { message: "Order not found." };
  }
  if (order.paymentStatus === "paid") redirect(orderLink(order.number, order.accessToken));
  if (order.status !== "pending_payment") return { message: "This order is no longer waiting for payment." };

  const pay = await startPayment(order.id);
  if (pay.provider !== "test_gateway") return { message: "This order uses a different payment gateway." };

  if (outcome === "fail") {
    await markPaymentFailed(pay.id, "Declined by the test gateway (simulated failure)");
    revalidatePath(`/checkout/pay/${order.number}`);
    return { message: "The test payment was declined (simulated). Nothing was charged. You can try again." };
  }

  // Gateway side: the payment is approved and signed.
  const providerPaymentId = `tg_pay_${randomBytes(10).toString("base64url")}`;
  const signature = hmacHex(`${pay.providerOrderId}|${providerPaymentId}`, testGatewaySecret());
  // Shop side: verify the signature before trusting the payment.
  if (!verifyCheckoutSignature(pay.providerOrderId, providerPaymentId, signature, testGatewaySecret())) {
    return { message: "The payment could not be verified." };
  }
  await markOrderPaid(pay.id, { providerPaymentId, method: "test", via: "signature" });
  revalidatePath("/", "layout");
  redirect(orderLink(order.number, order.accessToken, "&paid=1"));
}
