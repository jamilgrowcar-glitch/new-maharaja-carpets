import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { can, requireStaff } from "@/lib/auth";
import { BASE } from "@/lib/quotation/labels";
import { today } from "@/lib/quotation/server";
import { listQuotations } from "@/lib/quotation/stats";
import { Notice, Pager, QuotationFilter, QuotationTable, QuoteHead } from "@/components/quotation/Bits";

export const metadata: Metadata = { title: "Quotation History" };

export default async function HistoryPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const staff = await requireStaff("quotations.view");
  const sp = await searchParams;
  const filter = { q: sp.q, status: sp.status, from: sp.from, to: sp.to };
  const page = Math.max(1, Number(sp.page) || 1);
  const r = await listQuotations(filter, page);
  const href = (p: number) => `${BASE}/history?${new URLSearchParams(Object.entries({ ...filter, page: String(p) }).filter((e): e is [string, string] => Boolean(e[1])))}`;
  return (
    <div>
      <QuoteHead title="Quotation History" actions={can(staff, "quotations.edit") && <Link href={`${BASE}/new`} className="btn btn-primary btn-sm"><Plus className="size-4" aria-hidden="true" /> New quotation</Link>}>
        Every quotation and every revision. Finalised ones are never changed or deleted.
      </QuoteHead>
      {sp.deleted && <Notice>Draft {sp.deleted} deleted.</Notice>}
      <div className="my-6"><QuotationFilter action={`${BASE}/history`} values={filter} /></div>
      <p className="mb-3 text-sm text-stone" role="status">{r.count} {r.count === 1 ? "quotation" : "quotations"}</p>
      <QuotationTable rows={r.rows} today={today()} empty="No quotation matches. Change the search or clear it." />
      <Pager page={page} pages={r.pages} href={href} />
    </div>
  );
}