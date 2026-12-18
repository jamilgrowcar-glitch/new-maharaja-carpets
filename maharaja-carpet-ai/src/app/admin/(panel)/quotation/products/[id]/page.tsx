import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { can, requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { paiseToRupeesInput } from "@/lib/money";
import { BASE, rateText } from "@/lib/quotation/labels";
import { effectiveGst, groupTree } from "@/lib/quotation/master";
import { SavedNote } from "@/components/admin/SavedNote";
import { QuoteHead } from "@/components/quotation/Bits";
import { MasterItemForm, RemoveItem } from "@/components/quotation/MasterForms";

export const metadata: Metadata = { title: "Product or service" };

/** /products/new adds one, /products/12 changes one. */
export default async function ProductPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; group?: string }> }) {
  const staff = await requireStaff("quotations.master");
  const { id } = await params;
  const sp = await searchParams;
  const isNew = id === "new";
  const [it, rows] = await Promise.all([isNew ? null : db.quoteCatalogItem.findUnique({ where: { id: Number(id) || 0 } }), db.quoteGroup.findMany()]);
  if (!isNew && !it) notFound();
  const tree = groupTree(rows);
  const group = tree.find((g) => g.id === it?.groupId);
  const fromGroup = group ? effectiveGst(null, group) : null;
  const cost = can(staff, "quotations.cost");
  const uses = it ? await db.salesQuotationItem.count({ where: { catalogItemId: it.id } }) : 0;
  return (
    <div>
      <QuoteHead title={it?.name ?? "Add product or service"} actions={<Link href={`${BASE}/products${group ? `?group=${group.id}` : ""}`} className="btn btn-outline btn-sm">Back to the list</Link>}>
        {it ? `${group?.path}${it.isActive ? "" : " · Archived"} · on ${uses} quotation ${uses === 1 ? "line" : "lines"}` : "Only the name and category are needed."}
      </QuoteHead>
      {sp.saved && <SavedNote stamp={sp.saved}>Saved. Existing quotations keep their own text and prices.</SavedNote>}
      <div className="mt-6">
        <MasterItemForm
          key={it?.updatedAt.getTime() ?? "new"} showCost={cost}
          groups={tree.map((g) => ({ value: g.id, label: g.path }))}
          inherited={fromGroup != null ? `Empty = ${rateText(fromGroup)} from the category.` : "Empty = the category's rate, or chosen on the quotation."}
          item={it
            ? { id: it.id, groupId: it.groupId, name: it.name, description: it.description, kind: it.kind, unit: it.unit, hsnSac: it.hsnSac, gstRate: it.gstRate == null ? "" : String(it.gstRate), price: paiseToRupeesInput(it.pricePaise), cost: cost ? paiseToRupeesInput(it.costPaise) : "", image: it.imageFile, isActive: it.isActive }
            : { id: 0, groupId: Number(sp.group) || 0, name: "", description: "", kind: "goods", unit: "sq ft", hsnSac: "", gstRate: "", price: "", cost: "", image: "", isActive: true }}
        />
      </div>
      {it && <section className="panel mt-6 p-5"><h2 className="text-xl">Hide or delete</h2><div className="mt-3"><RemoveItem id={it.id} name={it.name} isActive={it.isActive} /></div></section>}
    </div>
  );
}