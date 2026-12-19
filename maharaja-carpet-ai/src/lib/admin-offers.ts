import "server-only";
import { formatYmd } from "@/lib/booking-dates";
import { db } from "@/lib/db";

/** Helpers for the Coupons and Campaigns screens in admin. */

/** "Office Furniture › Chairs" for every category, and every product, for the tick lists. */
export async function pickOptions() {
  const [cats, products] = await Promise.all([
    db.category.findMany({ select: { id: true, name: true, parentId: true } }),
    db.product.findMany({ select: { id: true, name: true, sku: true, isPublished: true }, orderBy: { name: "asc" } }),
  ]);
  const byId = new Map(cats.map((c) => [c.id, c]));
  const path = (id: number): string => {
    const c = byId.get(id)!;
    return c.parentId && byId.has(c.parentId) ? `${path(c.parentId)} › ${c.name}` : c.name;
  };
  return {
    categories: cats.map((c) => ({ id: c.id, label: path(c.id) })).sort((a, b) => a.label.localeCompare(b.label)),
    products: products.map((p) => ({ id: p.id, label: `${p.name} (${p.sku})${p.isPublished ? "" : ", not published"}` })),
  };
}

/** "15 Dec 2026 to 31 Dec 2026", "Until 31 Dec 2026", "Always" */
export function datesText(r: { startsOn: string; endsOn: string }) {
  const d = (s: string) => formatYmd(s).replace(/^\w+, /, "");
  if (r.startsOn && r.endsOn) return r.startsOn === r.endsOn ? d(r.startsOn) : `${d(r.startsOn)} to ${d(r.endsOn)}`;
  if (r.startsOn) return `From ${d(r.startsOn)}`;
  if (r.endsOn) return `Until ${d(r.endsOn)}`;
  return "Always";
}

export type OfferStatus = { label: string; live: boolean };

/** on = switched on (coupon) or published (campaign) */
export function offerStatus(r: { startsOn: string; endsOn: string }, on: boolean, today: string, words: { on: string; off: string }): OfferStatus {
  if (!on) return { label: words.off, live: false };
  if (r.endsOn && r.endsOn < today) return { label: "Ended", live: false };
  if (r.startsOn && r.startsOn > today) return { label: "Starts later", live: false };
  return { label: words.on, live: true };
}

/** Orders using each coupon. Cancelled orders don't count; orders from payment tests are counted apart. */
export async function couponUsage(couponId?: number) {
  const rows = await db.order.groupBy({
    by: ["couponId", "isTest"],
    where: { couponId: couponId ?? { not: null }, status: { not: "cancelled" } },
    _count: { _all: true },
    _sum: { discountPaise: true },
  });
  const out = new Map<number, { uses: number; discount: number; tests: number }>();
  for (const r of rows) {
    const u = out.get(r.couponId!) ?? { uses: 0, discount: 0, tests: 0 };
    if (r.isTest) u.tests += r._count._all;
    else {
      u.uses += r._count._all;
      u.discount += r._sum.discountPaise ?? 0;
    }
    out.set(r.couponId!, u);
  }
  return out;
}
