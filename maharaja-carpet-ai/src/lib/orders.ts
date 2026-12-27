import "server-only";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { effectivePrice, variantPrice } from "@/lib/money";
import { financialYear, orderTotals, taxTypeFor } from "@/lib/order-math";
import { createGatewayOrder, paymentMode, razorpay } from "@/lib/payments";
import { getSiteSettings } from "@/lib/settings";
import { sameToken } from "@/lib/signatures";
import { sendMail, siteUrl } from "@/lib/mail";
import { formatINR } from "@/lib/money";
import type { AddressInput } from "@/lib/address";
import { checkCoupon, couponInclude } from "@/lib/coupons";
import type { Prisma } from "@/generated/prisma/client";

/**
 * Orders: placing, holding stock, confirming payment, cancelling.
 *
 * Stock is taken off as soon as an order is placed and held for HOLD_MINUTES while
 * the customer pays. If payment does not arrive in time, the order is cancelled and
 * the stock goes back. Every stock change is recorded in StockMovement.
 */

export const HOLD_MINUTES = 30;
type Tx = Prisma.TransactionClient;

export class CheckoutError extends Error {}
/** The total is not the one the customer saw on the checkout page. */
export class TotalChangedError extends CheckoutError {}

export async function nextSequence(tx: Tx, key: string) {
  const s = await tx.sequence.upsert({ where: { key }, create: { key, value: 1 }, update: { value: { increment: 1 } } });
  return s.value;
}

/** Keeps a product's total stock equal to the sum of its active options. */
async function syncProductStock(tx: Tx, productId: number) {
  const variants = await tx.productVariant.findMany({ where: { productId }, select: { stock: true, isActive: true } });
  if (variants.length === 0) return;
  await tx.product.update({ where: { id: productId }, data: { stock: variants.filter((v) => v.isActive).reduce((s, v) => s + v.stock, 0) } });
}

/** Changes stock by `change` (negative = take off). Returns false if there was not enough. */
export async function changeStock(
  tx: Tx,
  item: { productId: number; variantId: number | null },
  change: number,
  meta: { reason: string; note?: string; orderId?: number; userId?: number | null; allowNegative?: boolean },
) {
  let after: number;
  if (item.variantId) {
    const where = { id: item.variantId, productId: item.productId, ...(change < 0 && !meta.allowNegative ? { stock: { gte: -change } } : {}) };
    const r = await tx.productVariant.updateMany({ where, data: { stock: { increment: change } } });
    if (r.count === 0) return false;
    after = (await tx.productVariant.findUniqueOrThrow({ where: { id: item.variantId }, select: { stock: true } })).stock;
    await syncProductStock(tx, item.productId);
  } else {
    const where = { id: item.productId, ...(change < 0 && !meta.allowNegative ? { stock: { gte: -change } } : {}) };
    const r = await tx.product.updateMany({ where, data: { stock: { increment: change } } });
    if (r.count === 0) return false;
    after = (await tx.product.findUniqueOrThrow({ where: { id: item.productId }, select: { stock: true } })).stock;
  }
  await tx.stockMovement.create({
    data: { productId: item.productId, variantId: item.variantId, change, stockAfter: after, reason: meta.reason, note: meta.note ?? "", orderId: meta.orderId, userId: meta.userId ?? null },
  });
  return true;
}

async function releaseStock(tx: Tx, orderId: number, note: string) {
  const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } });
  if (order.stockReleased) return;
  // Give back exactly what this order still holds, according to the stock history. A late-paid
  // order may hold only some of its items, so the ordered quantity is not always the right number.
  const held = new Map<string, number>();
  for (const m of await tx.stockMovement.findMany({ where: { orderId }, select: { productId: true, variantId: true, change: true } })) {
    const key = `${m.productId}:${m.variantId ?? ""}`;
    held.set(key, (held.get(key) ?? 0) - m.change);
  }
  for (const it of order.items) {
    if (!it.productId) continue;
    const key = `${it.productId}:${it.variantId ?? ""}`;
    const quantity = held.get(key) ?? 0;
    if (quantity <= 0) continue;
    held.delete(key);
    const exists = it.variantId
      ? await tx.productVariant.findUnique({ where: { id: it.variantId }, select: { id: true } })
      : await tx.product.findUnique({ where: { id: it.productId }, select: { id: true } });
    if (exists) await changeStock(tx, { productId: it.productId, variantId: it.variantId }, quantity, { reason: "order_cancelled", note, orderId });
  }
  await tx.order.update({ where: { id: orderId }, data: { stockReleased: true } });
}

// ── Placing an order ────────────────────────────────────────

export type PlaceOrderInput = {
  cartId: string;
  userId: number | null;
  contact: { name: string; email: string; phone: string };
  address: AddressInput;
  note: string;
  /** The total shown on the checkout page. If it is no longer right, the order is not placed. */
  expectedTotal?: number;
};

export async function placeOrder(input: PlaceOrderInput) {
  const mode = paymentMode();
  if (mode.provider === "none") throw new CheckoutError(`${mode.reason} Please contact us to complete your order.`);

  await expireStaleOrders();
  // An older unpaid order from this cart is replaced by this one (its stock goes back first).
  const older = await db.order.findMany({ where: { cartId: input.cartId, status: "pending_payment" }, select: { id: true } });
  for (const o of older) await cancelOrder(o.id, { note: "Replaced by a newer order from the same cart." });

  const items = await db.cartItem.findMany({
    where: { cartId: input.cartId },
    orderBy: { createdAt: "asc" },
    include: { product: { include: { variants: { where: { isActive: true }, select: { id: true } } } }, variant: true },
  });
  if (items.length === 0) throw new CheckoutError("Your cart is empty.");

  const lines = items.map((it) => {
    const p = it.product;
    const label = `“${p.name}${it.variant ? ` (${it.variant.name})` : ""}”`;
    if (!p.isPublished || p.isDemo || p.priceType !== "fixed") throw new CheckoutError(`${label} can no longer be bought online. Please remove it from your cart.`);
    if (p.variants.length > 0 && (!it.variant || !it.variant.isActive)) throw new CheckoutError(`Please choose an available option for ${label}.`);
    const price = it.variant ? variantPrice(p, it.variant) : effectivePrice(p);
    if (price.current == null || price.current <= 0) throw new CheckoutError(`${label} has no price. Please remove it from your cart.`);
    return {
      productId: p.id,
      categoryId: p.categoryId,
      onSale: price.onSale,
      variantId: it.variant?.id ?? null,
      name: p.name,
      variantName: it.variant?.name ?? "",
      sku: it.variant?.sku ?? p.sku,
      hsnCode: p.hsnCode,
      unit: p.unit,
      quantity: it.quantity,
      unitPricePaise: price.current,
      priceIncludesTax: p.priceIncludesTax,
      gstRate: p.gstRate,
      isDemo: p.isDemo,
      label,
    };
  });

  const settings = await getSiteSettings();
  const taxType = taxTypeFor(settings.state, input.address.state);
  const rates = { deliveryFeePaise: settings.deliveryFeePaise, freeDeliveryAbovePaise: settings.freeDeliveryAbovePaise, taxType };
  const couponId = (await db.cart.findUnique({ where: { id: input.cartId }, select: { couponId: true } }))?.couponId;

  const a = input.address;
  const order = await db.$transaction(async (tx) => {
    // Taking the order number first makes orders wait for each other, so a limited code can't be used twice at once.
    const seq = await nextSequence(tx, "order");

    let totals = orderTotals(lines, rates);
    const coupon = couponId ? await tx.coupon.findUnique({ where: { id: couponId }, include: couponInclude }) : null;
    let applied = false;
    let shares: number[] = [];
    if (coupon) {
      const buyer = { userId: input.userId, email: input.contact.email, phone: input.contact.phone };
      const r = await checkCoupon(tx, coupon, lines.map((l) => ({ ...l, amountPaise: l.unitPricePaise * l.quantity })), buyer, input.cartId);
      if (r.ok) {
        totals = orderTotals(lines, { ...rates, discounts: r.shares, freeDelivery: r.freeDelivery });
        applied = true;
        shares = r.shares;
      } else if (input.expectedTotal !== totals.total) {
        // Never charge more than the customer saw: they decide whether to go on without the code.
        throw new CheckoutError(`${r.message} Remove the code to place the order without it.`);
      }
    }
    if (totals.total < 100) throw new CheckoutError("The order total must be at least ₹1.");
    if (input.expectedTotal != null && input.expectedTotal !== totals.total) {
      throw new TotalChangedError(`The total is now ${formatINR(totals.total)}, not ${formatINR(input.expectedTotal)}. Please check the order summary and place the order again.`);
    }
    const created = await tx.order.create({
      data: {
        number: `ORD-${100000 + seq}`,
        accessToken: randomBytes(24).toString("base64url"),
        userId: input.userId,
        cartId: input.cartId,
        customerName: input.contact.name,
        email: input.contact.email,
        phone: input.contact.phone,
        shipName: a.fullName,
        shipPhone: a.phone,
        shipLine1: a.line1,
        shipLine2: a.line2,
        shipLandmark: a.landmark,
        shipCity: a.city,
        shipState: a.state,
        shipPincode: a.pincode,
        buyerGstin: a.gstin,
        buyerCompany: a.companyName,
        subtotalPaise: totals.subtotal,
        discountPaise: totals.discount,
        couponId: applied ? coupon!.id : null,
        couponCode: applied ? coupon!.code : "",
        taxablePaise: totals.taxable,
        taxPaise: totals.tax,
        cgstPaise: totals.cgst,
        sgstPaise: totals.sgst,
        igstPaise: totals.igst,
        deliveryPaise: totals.delivery,
        totalPaise: totals.total,
        taxType,
        sellerState: settings.state,
        customerNote: input.note,
        reservedUntil: new Date(Date.now() + HOLD_MINUTES * 60_000),
        isTest: mode.isTest,
        items: {
          create: lines.map((l, i) => ({
            productId: l.productId, variantId: l.variantId, name: l.name, variantName: l.variantName, sku: l.sku, hsnCode: l.hsnCode,
            unit: l.unit, quantity: l.quantity, unitPricePaise: l.unitPricePaise, priceIncludesTax: l.priceIncludesTax, gstRate: l.gstRate,
            discountPaise: shares[i] ?? 0, taxablePaise: totals.lines[i].taxable, taxPaise: totals.lines[i].tax, totalPaise: totals.lines[i].total, isDemo: l.isDemo,
          })),
        },
        history: { create: { status: "pending_payment", note: `Order placed${applied ? ` with code ${coupon!.code}` : ""}. Waiting for payment.` } },
      },
    });
    for (const l of lines) {
      const ok = await changeStock(tx, { productId: l.productId, variantId: l.variantId }, -l.quantity, { reason: "order", note: `Held for order ${created.number}`, orderId: created.id });
      if (!ok) {
        const left = l.variantId
          ? (await tx.productVariant.findUnique({ where: { id: l.variantId }, select: { stock: true } }))?.stock ?? 0
          : (await tx.product.findUnique({ where: { id: l.productId }, select: { stock: true } }))?.stock ?? 0;
        throw new CheckoutError(left > 0 ? `Only ${left} of ${l.label} left. Please update your cart.` : `${l.label} has just sold out. Please remove it from your cart.`);
      }
    }
    return created;
  });

  try {
    await startPayment(order.id);
  } catch (e) {
    console.error("Could not create the gateway order:", e);
    await cancelOrder(order.id, { note: "The payment could not be started." });
    throw new CheckoutError("We could not start the payment. Nothing has been charged. Please try again in a moment.");
  }
  return order;
}

/** Creates a payment attempt at the gateway for an unpaid order (or returns the open one). */
export async function startPayment(orderId: number) {
  const order = await db.order.findUniqueOrThrow({ where: { id: orderId }, include: { payments: { orderBy: { createdAt: "desc" } } } });
  const open = order.payments.find((p) => p.status === "created");
  if (open) return open;
  const mode = paymentMode();
  if (mode.provider === "none") throw new CheckoutError(mode.reason);
  const providerOrderId = await createGatewayOrder(mode, order.totalPaise, order.number);
  return db.payment.create({
    data: { orderId: order.id, provider: mode.provider, providerOrderId, amountPaise: order.totalPaise, isTest: mode.isTest },
  });
}

// ── Payment confirmed ───────────────────────────────────────

/**
 * Marks a payment and its order as paid. Only call this after the server has verified the payment
 * (gateway signature checked and payment confirmed with the gateway, or a signed webhook).
 * Safe to call twice: the second call changes nothing.
 */
export async function markOrderPaid(paymentId: number, info: { providerPaymentId: string; method?: string; via: "signature" | "webhook" }) {
  const result = await db.$transaction(async (tx) => {
    const pay = await tx.payment.findUniqueOrThrow({ where: { id: paymentId }, include: { order: { include: { items: true } } } });
    if (pay.status === "paid") return { changed: false, orderId: pay.orderId };
    await tx.payment.update({
      where: { id: pay.id },
      data: { status: "paid", providerPaymentId: info.providerPaymentId, method: info.method ?? "", verifiedVia: info.via, errorMessage: "" },
    });
    const order = pay.order;
    const via = info.via === "webhook" ? "confirmed by the payment gateway" : "verified with the payment gateway";

    if (order.paymentStatus === "paid") {
      // Staff-only: the order's admin note (customers see the timeline, not this note).
      await tx.order.update({ where: { id: order.id }, data: { adminNote: `${order.adminNote}\nA second payment (${info.providerPaymentId}) was received for this order. Refund it from the payment gateway dashboard.`.trim() } });
      return { changed: false, orderId: order.id };
    }

    // Paid after the hold expired and the order was cancelled: try to take the stock again.
    let stockNote = "";
    if (order.status === "cancelled" && order.stockReleased) {
      let allOk = true;
      for (const it of order.items) {
        if (!it.productId) { allOk = false; continue; }
        const ok = await changeStock(tx, { productId: it.productId, variantId: it.variantId }, -it.quantity, { reason: "order", note: `Taken again for late-paid order ${order.number}`, orderId: order.id });
        if (!ok) allOk = false;
      }
      stockNote = allOk ? " The items were reserved again." : " We will contact you about item availability.";
      if (!allOk) {
        await tx.order.update({ where: { id: order.id }, data: { adminNote: `${order.adminNote}\nStock problem: paid after the hold expired; some items could not be reserved again.`.trim() } });
      }
    }

    await tx.order.update({
      where: { id: order.id },
      data: { paymentStatus: "paid", status: "confirmed", paidAt: new Date(), reservedUntil: null, cancelledAt: null, stockReleased: false },
    });
    await tx.orderEvent.create({ data: { orderId: order.id, status: "confirmed", note: `Payment of ${formatINR(pay.amountPaise)} received and ${via}${pay.isTest ? " (TEST payment, no real money)" : ""}.${stockNote}` } });

    // GST invoice. Test orders use a separate TEST series so real invoice numbers have no gaps.
    const settings = await tx.siteSetting.findUnique({ where: { id: 1 } });
    const fy = financialYear(new Date());
    const prefix = pay.isTest ? "TEST" : settings?.invoicePrefix || "INV";
    const seq = await nextSequence(tx, `invoice:${prefix}:${fy}`);
    await tx.invoice.create({
      data: {
        number: `${prefix}/${fy}/${String(seq).padStart(5, "0")}`,
        orderId: order.id,
        financialYear: fy,
        sellerName: settings?.brandName ?? "",
        sellerAddress: [settings?.addressLine, [settings?.city, settings?.state, settings?.pincode].filter(Boolean).join(", ")].filter(Boolean).join(", "),
        sellerGstin: settings?.gstin ?? "",
        sellerState: settings?.state ?? "",
      },
    });
    return { changed: true, orderId: order.id };
  });

  if (result.changed) await afterPaid(result.orderId);
  return result;
}

/** After payment: empty the ordered items from the cart and email the customer. */
async function afterPaid(orderId: number) {
  const order = await db.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } });
  if (order.cartId) {
    for (const it of order.items) {
      await db.cartItem.deleteMany({ where: { cartId: order.cartId, productId: it.productId ?? -1, variantId: it.variantId } });
    }
    if (order.couponId) await db.cart.updateMany({ where: { id: order.cartId, couponId: order.couponId }, data: { couponId: null } });
  }
  const { brandName } = await getSiteSettings();
  const lines = order.items.map((i) => `- ${i.quantity} x ${i.name}${i.variantName ? ` (${i.variantName})` : ""}: ${formatINR(i.unitPricePaise * i.quantity)}${i.priceIncludesTax ? "" : " + GST"}`).join("\n");
  const discount = order.discountPaise > 0 ? `Discount (${order.couponCode}): -${formatINR(order.discountPaise)}\n` : order.couponCode ? `Code ${order.couponCode}: free delivery\n` : "";
  const r = await sendMail(
    order.email,
    `${brandName}: order ${order.number} confirmed`,
    `Hello ${order.customerName},\n\nThank you. We have received your payment for order ${order.number}.\n\n${lines}\n${discount}Total: ${formatINR(order.totalPaise)}\n\nView your order and invoice:\n${siteUrl(`/order/${order.number}?t=${order.accessToken}`)}\n${order.isTest ? "\nThis was a TEST order: no real money was taken.\n" : ""}`,
  );
  if (r.sent) await db.orderEvent.create({ data: { orderId, status: order.status, note: `Confirmation email sent to ${order.email}.` } });
}

/** Records a failed attempt reported by the gateway. The order stays open so the customer can try again. */
export async function markPaymentFailed(paymentId: number, message: string) {
  const pay = await db.payment.findUnique({ where: { id: paymentId } });
  if (!pay || pay.status !== "created") return;
  await db.payment.update({ where: { id: pay.id }, data: { status: "failed", errorMessage: message.slice(0, 300) } });
  await db.order.updateMany({ where: { id: pay.orderId, paymentStatus: "unpaid" }, data: { paymentStatus: "failed" } });
  await db.orderEvent.create({ data: { orderId: pay.orderId, status: "pending_payment", note: `Payment attempt failed: ${message.slice(0, 200)}` } });
}

// ── Cancelling ──────────────────────────────────────────────

export async function cancelOrder(orderId: number, opts: { note: string; byUserId?: number | null }) {
  await db.$transaction(async (tx) => {
    const order = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
    if (order.status === "cancelled") return;
    if (order.status === "shipped" || order.status === "delivered") throw new CheckoutError("This order has already been dispatched and cannot be cancelled here.");
    await releaseStock(tx, orderId, opts.note);
    await tx.order.update({ where: { id: orderId }, data: { status: "cancelled", cancelledAt: new Date(), reservedUntil: null } });
    await tx.payment.updateMany({ where: { orderId, status: "created" }, data: { status: "failed", errorMessage: "Order cancelled" } });
    if (order.paymentStatus === "paid") {
      await tx.order.update({ where: { id: orderId }, data: { adminNote: `${order.adminNote}\nCancelled after payment: issue the refund from the payment gateway dashboard, then mark it refunded here.`.trim() } });
    }
    await tx.orderEvent.create({ data: { orderId, status: "cancelled", note: opts.note, byUserId: opts.byUserId ?? null } });
  });
}

/**
 * Cancels unpaid orders whose hold has run out, putting their stock back.
 * For Razorpay orders the gateway is asked first, in case the payment did go through.
 */
export async function expireStaleOrders() {
  const stale = await db.order.findMany({
    where: { status: "pending_payment", reservedUntil: { lt: new Date() } },
    // Failed attempts are asked about too: a customer can be declined once and then pay
    // in the same Razorpay window, and close the browser before we hear about it.
    include: { payments: { where: { status: { in: ["created", "failed"] } } } },
    take: 50,
  });
  for (const o of stale) {
    let paid = false;
    for (const p of o.payments.filter((x) => x.provider === "razorpay")) {
      try {
        const res = await razorpay().orders.fetchPayments(p.providerOrderId);
        const captured = res.items.find((x) => x.status === "captured" && Number(x.amount) === p.amountPaise && x.currency === "INR");
        if (captured) {
          await markOrderPaid(p.id, { providerPaymentId: captured.id, method: captured.method, via: "signature" });
          paid = true;
        }
      } catch (e) {
        console.error("Could not check payment with Razorpay; will try again later.", e);
        paid = true; // do not cancel while unsure
      }
    }
    if (!paid) await cancelOrder(o.id, { note: `Payment was not completed within ${HOLD_MINUTES} minutes, so the items were released.` });
  }
}

/** Who may see an order: its customer, anyone with its secret link, or staff. */
export function canViewOrder(order: { userId: number | null; accessToken: string }, who: { customerId?: number | null; token?: string | null; staff?: boolean }) {
  if (who.staff) return true;
  if (who.customerId && order.userId === who.customerId) return true;
  return sameToken(order.accessToken, who.token);
}
