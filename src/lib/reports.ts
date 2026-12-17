import "server-only";
import { db } from "@/lib/db";
import { istParts } from "@/lib/booking-dates";
import { istRange, periodDays, type Period } from "@/lib/report-periods";

/**
 * Figures for Admin > Reports. Test orders and test payments are always left out.
 * Sales are counted on the day the payment was confirmed by the server (paidAt).
 */
export async function salesReport(p: Period) {
  const range = istRange(p);
  const where = { isTest: false, paidAt: range, paymentStatus: { in: ["paid", "refunded"] } };
  const orders = await db.order.findMany({
    where,
    select: { totalPaise: true, taxablePaise: true, cgstPaise: true, sgstPaise: true, igstPaise: true, deliveryPaise: true, discountPaise: true, paidAt: true, paymentStatus: true, quoteRequestId: true },
  });
  const t = { count: 0, total: 0, taxable: 0, cgst: 0, sgst: 0, igst: 0, delivery: 0, refundedCount: 0, refunded: 0, fromQuotes: 0, discount: 0, discounted: 0 };
  const byMonth = periodDays(p) > 62;
  const buckets = new Map<string, { count: number; total: number }>();
  for (const o of orders) {
    if (o.paymentStatus === "refunded") {
      t.refundedCount++;
      t.refunded += o.totalPaise;
      continue;
    }
    t.count++;
    t.total += o.totalPaise;
    t.taxable += o.taxablePaise;
    t.cgst += o.cgstPaise;
    t.sgst += o.sgstPaise;
    t.igst += o.igstPaise;
    t.delivery += o.deliveryPaise;
    if (o.discountPaise > 0) {
      t.discounted++;
      t.discount += o.discountPaise;
    }
    if (o.quoteRequestId) t.fromQuotes++;
    const key = istParts(o.paidAt!).ymd.slice(0, byMonth ? 7 : 10);
    const b = buckets.get(key) ?? { count: 0, total: 0 };
    b.count++;
    b.total += o.totalPaise;
    buckets.set(key, b);
  }
  const itemWhere = { order: { ...where, paymentStatus: "paid" } };
  const [top, gst] = await Promise.all([
    db.orderItem.groupBy({
      by: ["sku", "name"],
      where: itemWhere,
      _sum: { quantity: true, totalPaise: true },
      orderBy: { _sum: { totalPaise: "desc" } },
      take: 10,
    }),
    db.orderItem.groupBy({ by: ["gstRate"], where: itemWhere, _sum: { taxablePaise: true, taxPaise: true }, orderBy: { gstRate: "asc" } }),
  ]);
  return {
    totals: t,
    byMonth,
    series: [...buckets.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([key, v]) => ({ key, ...v })),
    top: top.map((r) => ({ sku: r.sku, name: r.name, quantity: r._sum.quantity ?? 0, total: r._sum.totalPaise ?? 0 })),
    gst: gst.map((r) => ({ rate: r.gstRate, taxable: r._sum.taxablePaise ?? 0, tax: r._sum.taxPaise ?? 0 })),
  };
}

export async function serviceReport(p: Period) {
  const range = istRange(p);
  const [bookingsByStatus, bookingsByDivision, requests, sent, approved] = await Promise.all([
    db.booking.groupBy({ by: ["status"], where: { createdAt: range }, _count: { _all: true } }),
    db.booking.groupBy({ by: ["division"], where: { createdAt: range }, _count: { _all: true } }),
    db.quoteRequest.groupBy({ by: ["status"], where: { createdAt: range }, _count: { _all: true } }),
    db.quotation.count({ where: { sentAt: range } }),
    db.quotation.aggregate({ where: { status: "approved", respondedAt: range }, _count: { _all: true }, _sum: { totalPaise: true } }),
  ]);
  const count = (rows: { _count: { _all: number } }[]) => rows.reduce((s, r) => s + r._count._all, 0);
  return {
    bookings: { total: count(bookingsByStatus), byStatus: bookingsByStatus.map((r) => ({ key: r.status, n: r._count._all })), byDivision: bookingsByDivision.map((r) => ({ key: r.division, n: r._count._all })) },
    quotes: {
      requests: count(requests),
      byStatus: requests.map((r) => ({ key: r.status, n: r._count._all })),
      sent,
      approved: approved._count._all,
      approvedValue: approved._sum.totalPaise ?? 0,
    },
  };
}
