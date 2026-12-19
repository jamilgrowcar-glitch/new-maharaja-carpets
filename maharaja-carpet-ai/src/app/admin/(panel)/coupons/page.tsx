import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { couponUsage, datesText, offerStatus } from "@/lib/admin-offers";
import { todayIN } from "@/lib/campaigns";
import { couponWorth } from "@/lib/coupon-rules";
import { db } from "@/lib/db";
import { formatINR } from "@/lib/money";
import { stackLabels } from "@/lib/stack-table";
import { OfferBadge } from "@/components/admin/OfferBits";

export const metadata: Metadata = { title: "Coupons" };

export default async function CouponsAdmin({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  await requireStaff("coupons.edit");
  const { deleted } = await searchParams;
  const [coupons, usage] = await Promise.all([db.coupon.findMany({ orderBy: [{ isActive: "desc" }, { id: "desc" }] }), couponUsage()]);
  const today = todayIN();
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl">Coupons</h1>
          <p className="mt-1 text-stone">Discount codes customers enter in the cart or at checkout. One code per order.</p>
        </div>
        <Link href="/admin/coupons/new" className="btn btn-primary btn-sm"><Plus className="size-4" aria-hidden="true" /> New coupon</Link>
      </div>
      {deleted && <p role="status" className="mt-4 rounded-md border border-forest/30 bg-forest/5 p-4 text-sm text-forest-deep">Coupon deleted.</p>}
      <div className="panel stack-wrap mt-6 overflow-x-auto">
        <table className="stack-table w-full text-left text-sm" style={stackLabels("", "Gives", "Dates", "Used", "Discount given", "Status")}>
          <thead className="border-b border-ivory-deep text-xs uppercase tracking-wide text-stone">
            <tr>{["Code", "Gives", "Dates", "Used", "Discount given", "Status"].map((h) => <th key={h} scope="col" className="px-4 py-3">{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-ivory-deep">
            {coupons.map((c) => {
              const u = usage.get(c.id) ?? { uses: 0, discount: 0, tests: 0 };
              const full = c.isActive && c.totalLimit != null && u.uses >= c.totalLimit;
              return (
                <tr key={c.id}>
                  <td className="px-4 py-3">
                    <Link href={`/admin/coupons/${c.id}`} className="break-all font-semibold text-forest underline-offset-4 hover:underline">{c.code}</Link>
                    {c.description && <span className="block text-xs text-stone">{c.description}</span>}
                  </td>
                  <td className="px-4 py-3">{couponWorth(c)}{c.minOrderPaise > 0 && <span className="block text-xs text-stone">from {formatINR(c.minOrderPaise)}</span>}</td>
                  <td className="px-4 py-3">{datesText(c)}</td>
                  <td className="px-4 py-3">{u.uses}{c.totalLimit != null && ` of ${c.totalLimit}`}{u.tests > 0 && <span className="block text-xs text-stone">+ {u.tests} test</span>}</td>
                  <td className="px-4 py-3">{formatINR(u.discount)}</td>
                  <td className="px-4 py-3"><OfferBadge status={full ? { label: "Fully used", live: false } : offerStatus(c, c.isActive, today, { on: "Working", off: "Off" })} /></td>
                </tr>
              );
            })}
            {coupons.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-stone">No coupons yet. Create the first one to offer a discount.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
