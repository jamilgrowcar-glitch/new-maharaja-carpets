import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus } from "lucide-react";
import { can, requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { BASE } from "@/lib/quotation/labels";
import { customerOf, today } from "@/lib/quotation/server";
import { listQuotations } from "@/lib/quotation/stats";
import { SavedNote } from "@/components/admin/SavedNote";
import { Pager, QuotationFilter, QuotationTable, QuoteHead } from "@/components/quotation/Bits";
import { ArchiveContact, ContactForm } from "@/components/quotation/MasterForms";

export const metadata: Metadata = { title: "Customer" };

export default async function CustomerPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const staff = await requireStaff("quotations.view");
  const c = await db.quoteContact.findUnique({ where: { id: Number((await params).id) || 0 } });
  if (!c) notFound();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const filter = { q: sp.q, status: sp.status, from: sp.from, to: sp.to };
  const list = await listQuotations({ ...filter, customer: c.id }, page);
  const edit = can(staff, "quotations.edit");
  const here = `${BASE}/customers/${c.id}`;
  return (
    <div>
      <QuoteHead title={c.name} actions={edit && c.isActive && <Link href={`${BASE}/new?customer=${c.id}`} className="btn btn-primary btn-sm"><Plus className="size-4" aria-hidden="true" /> New quotation for this customer</Link>}>
        {[c.contactPerson, c.phone, c.email].filter(Boolean).join(" · ") || "No contact details yet"}{!c.isActive && " · Archived"}
      </QuoteHead>
      {c.userId && can(staff, "customers.view") && <p className="mt-3 text-sm"><Link href={`/admin/customers/${c.userId}`} className="font-semibold text-forest underline underline-offset-4">Open the website account of this customer</Link></p>}
      {sp.saved && <SavedNote stamp={sp.saved}>Customer saved.</SavedNote>}
      <section className="mt-8" aria-labelledby="cq-title">
        <h2 id="cq-title" className="text-2xl">Quotations</h2>
        <p className="text-sm text-stone">To reuse an earlier quotation, open it and press “Duplicate”.</p>
        <div className="my-4"><QuotationFilter action={here} values={filter} /></div>
        <QuotationTable rows={list.rows} today={today()} empty="No quotations for this customer here." />
        <Pager page={page} pages={list.pages} href={(p) => `${here}?${new URLSearchParams(Object.entries({ ...filter, page: String(p) }).filter((e): e is [string, string] => Boolean(e[1])))}`} />
      </section>
      {edit && (
        <section className="mt-8" aria-labelledby="cd-title">
          <h2 id="cd-title" className="mb-4 text-2xl">Details</h2>
          <ContactForm key={c.updatedAt.getTime()} id={c.id} initial={customerOf(c)} note={c.note} />
          <div className="mt-4"><ArchiveContact id={c.id} isActive={c.isActive} /></div>
        </section>
      )}
    </div>
  );
}