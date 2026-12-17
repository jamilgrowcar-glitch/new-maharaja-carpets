import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { BASE, linesOf } from "@/lib/quotation/labels";
import { pickList } from "@/lib/quotation/master";
import { getQuotationSettings, newEditor } from "@/lib/quotation/server";
import { Notice, QuoteHead } from "@/components/quotation/Bits";
import { QuotationEditor } from "@/components/quotation/Editor";
import { DeleteTemplate } from "@/components/quotation/MasterForms";

export const metadata: Metadata = { title: "Quotation template" };

/** /templates/new adds one, /templates/3 changes one. */
export default async function TemplatePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const staff = await requireStaff("quotations.master");
  const { id } = await params;
  const isNew = id === "new";
  const t = isNew ? null : await db.salesQuotationTemplate.findUnique({ where: { id: Number(id) || 0 } });
  if (!isNew && !t) notFound();
  const [s, catalog, initial, sp] = await Promise.all([getQuotationSettings(), pickList(), newEditor(staff, { template: t?.id }), searchParams]);
  return (
    <div>
      <QuoteHead title={t?.name ?? "New template"} actions={<><Link href={`${BASE}/templates`} className="btn btn-outline btn-sm">Back to the templates</Link>{t && <DeleteTemplate id={t.id} name={t.name} />}</>}>Quotations already made from a template don&rsquo;t change with it.</QuoteHead>
      {sp.saved && <Notice>Template saved.</Notice>}
      <div className="mt-6"><QuotationEditor key={id} initial={initial} catalog={catalog} subjects={linesOf(s.subjects)} sellerState={s.state} saved={null} validityDays={s.validityDays} template={{ id: t?.id ?? null, name: t?.name ?? "" }} /></div>
    </div>
  );
}