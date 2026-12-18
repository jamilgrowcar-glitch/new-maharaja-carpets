import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { can, requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatINR } from "@/lib/money";
import { BASE, dmy } from "@/lib/quotation/labels";
import { PAGE } from "@/lib/quotation/stats";
import { stackLabels } from "@/lib/stack-table";
import { Pager, QuoteHead } from "@/components/quotation/Bits";

export const metadata: Metadata = { title: "Customer Database" };

export default async function Customers({ searchParams }: { searchParams: Promise<{ q?: string; archived?: string; page?: string }> }) {
  const staff = await requireStaff("quotations.view");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const words = (sp.q ?? "").trim().split(/\s+/).filter(Boolean).slice(0, 6);
  const where = { isActive: sp.archived !== "1", AND: words.map((w) => ({ OR: ["name", "contactPerson", "phone", "email", "gstin", "billCity"].map((k) => ({ [k]: { contains: w, mode: "insensitive" as const } })) })) };
  const [rows, count] = await Promise.all([
    db.quoteContact.findMany({ where, orderBy: { name: "asc" }, skip: (page - 1) * PAGE, take: PAGE, include: { quotations: { where: { supersededAt: null, status: { not: "draft" } }, select: { totalPaise: true, date: true, status: true }, orderBy: { date: "desc" } } } }),
    db.quoteContact.count({ where }),
  ]);
  const heads = ["Customer", "Phone and email", "City", "Quotations", "Last quotation"];
  const edit = can(staff, "quotations.edit");
  const href = (p: number) => `${BASE}/customers?${new URLSearchParams({ ...(sp.q ? { q: sp.q } : {}), ...(sp.archived ? { archived: sp.archived } : {}), page: String(p) })}`;
  return (
    <div>
      <QuoteHead title="Customer Database" actions={edit && <Link href={`${BASE}/customers/new`} className="btn btn-primary btn-sm"><Plus className="size-4" aria-hidden="true" /> Add customer</Link>}>
        Customers you make quotations for. Website accounts can be picked as well when you create a quotation.
      </QuoteHead>
      <form role="search" className="my-6 flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1 basis-64"><label htmlFor="cq" className="field-label">Search</label><input id="cq" name="q" type="search" defaultValue={sp.q} placeholder="Name, phone, email, GSTIN or city" className="input" /></div>
        <div><label htmlFor="ca" className="field-label">Show</label><select id="ca" name="archived" defaultValue={sp.archived ?? ""} className="input"><option value="">Active customers</option><option value="1">Archived customers</option></select></div>
        <button type="submit" className="btn btn-primary btn-sm">Search</button>
      </form>
      <p className="mb-3 text-sm text-stone" role="status">{count} {count === 1 ? "customer" : "customers"}</p>
      <div className="panel stack-wrap overflow-x-auto">
        <table className="stack-table w-full text-left text-sm" style={stackLabels("", ...heads.slice(1))}>
          <thead className="border-b border-ivory-deep text-xs uppercase tracking-wide text-stone"><tr>{heads.map((h) => <th key={h} scope="col" className="px-4 py-3">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-ivory-deep">
            {rows.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-3"><Link href={`${BASE}/customers/${c.id}`} className="font-semibold text-forest underline-offset-4 hover:underline">{c.name}</Link>{c.contactPerson && <span className="block text-xs text-stone">{c.contactPerson}</span>}</td>
                <td className="px-4 py-3 [overflow-wrap:anywhere]">{c.phone || (!c.email && "–")}{c.email && <span className="block text-xs text-stone">{c.email}</span>}</td>
                <td className="px-4 py-3">{c.billCity || "–"}</td>
                <td className="px-4 py-3 tabular-nums">{c.quotations.length}{c.quotations.length > 0 && <span className="block text-xs text-stone">{formatINR(c.quotations.reduce((s, q) => s + q.totalPaise, 0))}</span>}</td>
                <td className="px-4 py-3 tabular-nums">{c.quotations[0] ? dmy(c.quotations[0].date) : "–"}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-stone">{words.length ? "No customer matches. Change the search or clear it." : "No customers here yet. They are added when you save a quotation, or with “Add customer”."}</td></tr>}
          </tbody>
        </table>
      </div>
      <Pager page={page} pages={Math.ceil(count / PAGE)} href={href} />
    </div>
  );
}