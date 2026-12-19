import type { Metadata } from "next";
import { requireStaff, can } from "@/lib/auth";
import { db } from "@/lib/db";
import { BASE, linesOf } from "@/lib/quotation/labels";
import { pickList } from "@/lib/quotation/master";
import { getQuotationSettings, newEditor, today, upcomingNumber } from "@/lib/quotation/server";
import { QuoteHead } from "@/components/quotation/Bits";
import { QuotationEditor } from "@/components/quotation/Editor";

export const metadata: Metadata = { title: "Create New Quotation" };

export default async function NewQuotation({ searchParams }: { searchParams: Promise<{ template?: string; customer?: string }> }) {
  const staff = await requireStaff("quotations.edit");
  const sp = await searchParams;
  const [template, customer] = [Number(sp.template) || 0, Number(sp.customer) || 0];
  const s = await getQuotationSettings();
  const [initial, catalog, templates, nextNumber] = await Promise.all([
    newEditor(staff, { template, contact: customer }), pickList(), db.salesQuotationTemplate.findMany({ orderBy: [{ sortOrder: "asc" }, { id: "asc" }], select: { id: true, name: true } }), upcomingNumber(s.numberFormat, today()),
  ]);
  return (
    <div>
      <QuoteHead title="Create New Quotation">Fill in what you know and save it as a draft. Prices and GST can be added later.</QuoteHead>
      {templates.length > 0 && (
        <form action={`${BASE}/new`} className="mt-5 flex flex-wrap items-end gap-3">
          {customer > 0 && <input type="hidden" name="customer" value={customer} />}
          <div className="min-w-60">
            <label htmlFor="tpl" className="field-label">Start from a template</label>
            <select id="tpl" name="template" defaultValue={template || ""} className="input"><option value="">No template</option>{templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
          </div>
          <button type="submit" className="btn btn-outline btn-sm min-h-[2.6rem]">Use</button>
        </form>
      )}
      <div className="mt-6">
        <QuotationEditor key={`${template}-${customer}`} initial={initial} catalog={catalog} subjects={linesOf(s.subjects)} sellerState={s.state} saved={null} nextNumber={nextNumber} validityDays={s.validityDays} mustAsk={s.requireApproval && !can(staff, "quotations.approve")} />
      </div>
    </div>
  );
}