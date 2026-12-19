import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { datesText, offerStatus } from "@/lib/admin-offers";
import { todayIN } from "@/lib/campaigns";
import { db } from "@/lib/db";
import { stackLabels } from "@/lib/stack-table";
import { OfferBadge } from "@/components/admin/OfferBits";

export const metadata: Metadata = { title: "Campaigns" };

export default async function CampaignsAdmin({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  await requireStaff("campaigns.edit");
  const { deleted } = await searchParams;
  const campaigns = await db.campaign.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "desc" }], include: { coupon: { select: { code: true } } } });
  const today = todayIN();
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl">Campaigns</h1>
          <p className="mt-1 text-stone">Promotions with a banner on the home page and a page of their own. They start and stop by themselves on the dates you set.</p>
        </div>
        <Link href="/admin/campaigns/new" className="btn btn-primary btn-sm"><Plus className="size-4" aria-hidden="true" /> New campaign</Link>
      </div>
      {deleted && <p role="status" className="mt-4 rounded-md border border-forest/30 bg-forest/5 p-4 text-sm text-forest-deep">Campaign deleted.</p>}
      <div className="panel stack-wrap mt-6 overflow-x-auto">
        <table className="stack-table w-full text-left text-sm" style={stackLabels("", "Dates", "Shown on", "Code", "Status")}>
          <thead className="border-b border-ivory-deep text-xs uppercase tracking-wide text-stone">
            <tr>{["Campaign", "Dates", "Shown on", "Code", "Status"].map((h) => <th key={h} scope="col" className="px-4 py-3">{h}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-ivory-deep">
            {campaigns.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-3"><Link href={`/admin/campaigns/${c.id}`} className="font-semibold text-forest underline-offset-4 hover:underline">{c.title}</Link></td>
                <td className="px-4 py-3">{datesText(c)}</td>
                <td className="px-4 py-3">{["Offers page", c.showOnHome && "Home page", c.showInBar && "Top bar"].filter(Boolean).join(", ")}</td>
                <td className="px-4 py-3">{c.coupon?.code ?? "–"}</td>
                <td className="px-4 py-3"><OfferBadge status={offerStatus(c, c.isPublished, today, { on: "Showing now", off: "Not published" })} /></td>
              </tr>
            ))}
            {campaigns.length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-stone">No campaigns yet. The website shows nothing about offers until you publish one.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
