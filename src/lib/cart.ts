import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { effectivePrice, variantPrice } from "@/lib/money";
import { orderTotals } from "@/lib/order-math";
import { getCurrentCustomer } from "@/lib/customer-auth";
import { checkCoupon, couponInclude } from "@/lib/coupons";
import { couponWorth, normaliseCode } from "@/lib/coupon-rules";
import { FOR_SALE } from "@/lib/for-sale";

/**
 * Shopping cart stored in the database.
 * - Guests: identified by a random id in a cookie.
 * - Signed-in customers: their own cart, so it follows them to other devices.
 *   A guest cart is merged into it when they sign in.
 * Prices are always recalculated from the database, never trusted from the browser.
 */

const CART_COOKIE = "cart_id";
export const MAX_QTY_PER_LINE = 9999;
const newCartId = () => randomBytes(18).toString("base64url");

export async function getCartId(create: boolean) {
  const customer = await getCurrentCustomer();
  if (customer) {
    const own = await db.cart.findUnique({ where: { userId: customer.id }, select: { id: true } });
    if (own) return own.id;
    if (!create) return null;
    const id = newCartId();
    await db.cart.create({ data: { id, userId: customer.id } });
    return id;
  }

  const jar = await cookies();
  const existing = jar.get(CART_COOKIE)?.value;
  if (existing && /^[A-Za-z0-9_-]{20,64}$/.test(existing)) {
    const cart = await db.cart.findUnique({ where: { id: existing }, select: { userId: true } });
    // A cart that belongs to an account is never reachable through the guest cookie.
    if (cart && cart.userId == null) return existing;
    if (!cart && create) {
      await db.cart.create({ data: { id: existing } });
      return existing;
    }
    if (!create) return null;
  }
  if (!create) return null;
  const id = newCartId();
  await db.cart.create({ data: { id } });
  jar.set(CART_COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 60,
  });
  return id;
}

export class CartError extends Error {}

/** How many units can still be sold for this product/variant. Quote-only items cannot be bought. */
async function availableStock(productId: number, variantId: number | null) {
  const product = await db.product.findFirst({
    where: { id: productId, ...FOR_SALE },
    include: { variants: { where: { isActive: true }, select: { id: true, stock: true } } },
  });
  if (!product) throw new CartError("This product is no longer available.");
  if (product.priceType !== "fixed" || product.pricePaise == null) throw new CartError("This product is priced on request. Please request a quote.");
  if (product.variants.length > 0) {
    const v = product.variants.find((x) => x.id === variantId);
    if (!v) throw new CartError("Please choose an option before adding to cart.");
    return { product, stock: v.stock };
  }
  if (variantId != null) throw new CartError("That option does not exist for this product.");
  return { product, stock: product.stock };
}

export async function addItem(productId: number, variantId: number | null, quantity: number) {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QTY_PER_LINE) throw new CartError("Please enter a valid quantity.");
  const { product, stock } = await availableStock(productId, variantId);
  const cartId = (await getCartId(true))!;
  const line = await db.cartItem.findFirst({ where: { cartId, productId, variantId } });
  const newQty = (line?.quantity ?? 0) + quantity;
  if (stock <= 0) throw new CartError("Sorry, this is out of stock.");
  if (newQty > stock) throw new CartError(`Only ${stock} available${line ? ` (you already have ${line.quantity} in your cart)` : ""}.`);
  if (line) await db.cartItem.update({ where: { id: line.id }, data: { quantity: newQty } });
  else await db.cartItem.create({ data: { cartId, productId, variantId, quantity } });
  return { name: product.name, quantity: newQty };
}

export async function setItemQuantity(itemId: number, quantity: number) {
  const cartId = await getCartId(false);
  if (!cartId) throw new CartError("Your cart is empty.");
  const line = await db.cartItem.findFirst({ where: { id: itemId, cartId } });
  if (!line) throw new CartError("That item is no longer in your cart.");
  if (quantity <= 0) {
    await db.cartItem.delete({ where: { id: line.id } });
    return;
  }
  if (!Number.isInteger(quantity) || quantity > MAX_QTY_PER_LINE) throw new CartError("Please enter a valid quantity.");
  const { stock } = await availableStock(line.productId, line.variantId);
  if (quantity > stock) throw new CartError(`Only ${stock} available.`);
  await db.cartItem.update({ where: { id: line.id }, data: { quantity } });
}

export async function removeItem(itemId: number) {
  const cartId = await getCartId(false);
  if (!cartId) return;
  await db.cartItem.deleteMany({ where: { id: itemId, cartId } });
}

async function loadLines(cartId: string) {
  const items = await db.cartItem.findMany({
    where: { cartId },
    orderBy: { createdAt: "asc" },
    include: {
      product: { include: { images: { orderBy: { sortOrder: "asc" }, take: 1 } } },
      variant: true,
    },
  });

  return items.map((it) => {
    const p = it.product;
    const price = it.variant ? variantPrice(p, it.variant) : effectivePrice(p);
    const unitPrice = price.current ?? 0;
    const lineTotal = unitPrice * it.quantity;
    const stock = it.variant ? it.variant.stock : p.stock;
    return {
      id: it.id,
      productId: p.id,
      categoryId: p.categoryId,
      name: p.name,
      slug: p.slug,
      variantName: it.variant?.name ?? null,
      sku: it.variant?.sku ?? p.sku,
      image: p.images[0] ?? null,
      unit: p.unit,
      quantity: it.quantity,
      unitPrice,
      regularPrice: price.regular,
      onSale: price.onSale,
      lineTotal,
      gstRate: p.gstRate,
      priceIncludesTax: p.priceIncludesTax,
      stock,
      problem:
        !p.isPublished || p.isDemo || p.priceType !== "fixed" || price.current == null
          ? "No longer available online"
          : it.variant && !it.variant.isActive
            ? "This option is no longer available"
            : stock <= 0
              ? "Out of stock"
              : it.quantity > stock
                ? `Only ${stock} available`
                : null,
      isDemo: p.isDemo,
    };
  });
}

type CartLine = Awaited<ReturnType<typeof loadLines>>[number];
/** A code the customer entered. `problem` = why it gives nothing right now. */
export type CartCoupon = { code: string; worth: string; description: string; discount: number; freeDelivery: boolean; problem: string | null };

const couponLines = (lines: CartLine[]) => lines.map((l) => ({ productId: l.productId, categoryId: l.categoryId, onSale: l.onSale, amountPaise: l.lineTotal }));
const pricedLines = (lines: CartLine[]) => lines.map((l) => ({ unitPricePaise: l.unitPrice, quantity: l.quantity, gstRate: l.gstRate, priceIncludesTax: l.priceIncludesTax }));

/** The current cart with up-to-date prices, coupon, GST and stock warnings. Delivery is added at checkout. */
export const getCart = cache(async () => {
  const cartId = await getCartId(false);
  const lines = cartId ? await loadLines(cartId) : [];
  const saved = cartId ? (await db.cart.findUnique({ where: { id: cartId }, select: { coupon: { include: couponInclude } } }))?.coupon : null;
  let coupon: CartCoupon | null = null;
  let discounts: number[] = [];
  if (saved) {
    const customer = await getCurrentCustomer();
    const r = await checkCoupon(db, saved, couponLines(lines), { userId: customer?.id, email: customer?.email, phone: customer?.phone }, cartId);
    coupon = { code: saved.code, worth: couponWorth(saved), description: saved.description, discount: r.ok ? r.discount : 0, freeDelivery: r.ok && r.freeDelivery, problem: r.ok ? null : r.message };
    if (r.ok) discounts = r.shares;
  }
  const t = orderTotals(pricedLines(lines), { deliveryFeePaise: 0, freeDeliveryAbovePaise: null, taxType: "unknown", discounts });
  return { lines, coupon, discounts, subtotal: t.subtotal, discount: t.discount, gst: t.tax, total: t.total, count: lines.reduce((s, l) => s + l.quantity, 0) };
});

export type CartView = Awaited<ReturnType<typeof getCart>>;

/**
 * Saves a code on the cart. A code that can't be used at all is refused with the reason.
 * One that only needs more in the cart is kept, and starts working by itself.
 */
export async function applyCoupon(input: string): Promise<{ message: string }> {
  const code = normaliseCode(input);
  if (!code) throw new CartError("Please enter a code.");
  const found = await db.coupon.findUnique({ where: { code }, include: couponInclude });
  if (!found) throw new WrongCodeError("This code is not valid.");
  const [cartId, customer] = [await getCartId(false), await getCurrentCustomer()];
  const lines = cartId ? await loadLines(cartId) : [];
  const r = await checkCoupon(db, found, couponLines(lines), { userId: customer?.id, email: customer?.email, phone: customer?.phone }, cartId);
  if (!r.ok && !r.waiting) throw new WrongCodeError(r.message);
  await db.cart.update({ where: { id: cartId ?? (await getCartId(true))! }, data: { couponId: found.id } });
  return { message: r.ok ? `Code ${found.code} applied: ${couponWorth(found)}.` : `Code ${found.code} saved. ${r.message}` };
}

/** The code does not exist or can't be used: counted, to slow down guessing. */
export class WrongCodeError extends CartError {}

export async function removeCoupon() {
  const cartId = await getCartId(false);
  if (cartId) await db.cart.update({ where: { id: cartId }, data: { couponId: null } });
}

/**
 * Called right after a customer signs in: moves the guest cart's items into their account cart.
 * Quantities are added together; anything above the stock is flagged on the cart page.
 */
export async function mergeGuestCart(userId: number) {
  const jar = await cookies();
  const guestId = jar.get(CART_COOKIE)?.value;
  if (!guestId) return;
  jar.delete(CART_COOKIE);
  const guest = await db.cart.findUnique({ where: { id: guestId }, include: { items: true } });
  if (!guest || guest.userId != null) return;

  const own = await db.cart.findUnique({ where: { userId } });
  if (!own) {
    await db.cart.update({ where: { id: guestId }, data: { userId } });
    return;
  }
  await db.$transaction(async (tx) => {
    for (const it of guest.items) {
      const line = await tx.cartItem.findFirst({ where: { cartId: own.id, productId: it.productId, variantId: it.variantId } });
      if (line) await tx.cartItem.update({ where: { id: line.id }, data: { quantity: Math.min(MAX_QTY_PER_LINE, line.quantity + it.quantity) } });
      else await tx.cartItem.create({ data: { cartId: own.id, productId: it.productId, variantId: it.variantId, quantity: it.quantity } });
    }
    // The code entered last (as a guest) wins.
    if (guest.couponId) await tx.cart.update({ where: { id: own.id }, data: { couponId: guest.couponId } });
    await tx.cart.delete({ where: { id: guestId } });
  });
}

/** Empties a cart after its order has been paid. */
export async function clearCart(cartId: string) {
  await db.cartItem.deleteMany({ where: { cartId } });
}

/** Number of distinct lines, for the header badge. */
export async function cartLineCount() {
  const cartId = await getCartId(false);
  if (!cartId) return 0;
  return db.cartItem.count({ where: { cartId } });
}
