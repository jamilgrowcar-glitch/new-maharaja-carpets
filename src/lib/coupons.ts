import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { istParts } from "@/lib/booking-dates";
import { evaluateCoupon, type CouponLine, type CouponResult } from "@/lib/coupon-rules";
import { paymentMode } from "@/lib/payments";

type Client = Pick<Prisma.TransactionClient, "order" | "category">;

/** Load coupons with this, so checkCoupon knows what they cover. */
export const couponInclude = { products: { select: { id: true } }, categories: { select: { id: true } } } satisfies Prisma.CouponInclude;
export type CouponWithScope = Prisma.CouponGetPayload<{ include: typeof couponInclude }>;

/** Who is buying: an account, or the email and mobile number of a guest. */
export type Buyer = { userId?: number | null; email?: string; phone?: string };

const buyerWhere = (b: Buyer): Prisma.OrderWhereInput | null => {
  const or: Prisma.OrderWhereInput[] = [];
  if (b.userId) or.push({ userId: b.userId });
  if (b.email) or.push({ email: b.email });
  if (b.phone) or.push({ phone: b.phone });
  return or.length ? { OR: or } : null;
};

/** Categories and everything under them. */
export async function withSubcategories(client: Pick<Client, "category">, ids: number[]) {
  const set = new Set(ids);
  if (set.size === 0) return set;
  const all = await client.category.findMany({ select: { id: true, parentId: true } });
  for (let grew = true; grew; ) {
    grew = false;
    for (const c of all) {
      if (c.parentId != null && set.has(c.parentId) && !set.has(c.id)) {
        set.add(c.id);
        grew = true;
      }
    }
  }
  return set;
}

/**
 * Checks a coupon against a cart and everything ordered so far.
 * Uses are counted from the orders themselves: a cancelled or unpaid-and-expired order gives its use back.
 * `cartId`: an unpaid order from this same cart is about to be replaced, so it does not count either.
 */
export async function checkCoupon(client: Client, coupon: CouponWithScope, lines: CouponLine[], buyer: Buyer, cartId: string | null): Promise<CouponResult> {
  const mode = paymentMode();
  const counted: Prisma.OrderWhereInput = {
    status: { not: "cancelled" },
    // Orders made while testing payments don't use up a real offer.
    isTest: mode.provider !== "none" && mode.isTest,
    ...(cartId ? { NOT: { cartId, status: "pending_payment" } } : {}),
  };
  const who = buyerWhere(buyer);
  const usedTotal = coupon.totalLimit != null ? await client.order.count({ where: { ...counted, couponId: coupon.id } }) : 0;
  const usedByCustomer = who && coupon.perCustomerLimit != null ? await client.order.count({ where: { ...counted, ...who, couponId: coupon.id } }) : 0;
  const earlier = who && coupon.firstOrderOnly ? await client.order.count({ where: { ...counted, ...who } }) : 0;
  return evaluateCoupon(coupon, lines, {
    today: istParts(new Date()).ymd,
    usedTotal,
    usedByCustomer,
    customerHasOrders: earlier > 0,
    productIds: new Set(coupon.products.map((p) => p.id)),
    categoryIds: await withSubcategories(client, coupon.categories.map((c) => c.id)),
  });
}

/* Slows down programs that try out codes: after 10 wrong ones, wait 15 minutes. Kept in memory. */
const WRONG_MAX = 10;
const WRONG_WINDOW_MS = 15 * 60_000;
const wrong = new Map<string, number[]>();

const recentWrong = (ip: string) => (wrong.get(ip) ?? []).filter((t) => t > Date.now() - WRONG_WINDOW_MS);
export const tooManyWrongCodes = (ip: string) => recentWrong(ip).length >= WRONG_MAX;
export function noteWrongCode(ip: string) {
  if (wrong.size > 5000) wrong.clear();
  wrong.set(ip, [...recentWrong(ip), Date.now()]);
}
