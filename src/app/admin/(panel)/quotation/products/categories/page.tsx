import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { BASE, rateText } from "@/lib/quotation/labels";
import { effectiveGst, groupTree } from "@/lib/quotation/master";
import { QuoteHead } from "@/components/quotation/Bits";
import { GroupForm } from "@/components/quotation/MasterForms";

export const metadata: Metadata = { title: "Categories" };

export default async function Categories() {
  await requireStaff("quotations.master");
  const tree = groupTree(await db.quoteGroup.findMany({ include: { _count: { select: { items: true, children: true } } } }));
  const parents = tree.filter((g) => !g.depth).map((g) => ({ value: g.id, label: g.name }));
  const next = Math.max(0, ...tree.map((g) => g.sortOrder)) + 1;
  return (
    <div>
      <QuoteHead title="Categories" actions={<Link href={`${BASE}/products`} className="btn btn-outline btn-sm">Back to the products</Link>}>
        Main categories and subcategories. A GST rate set here is used for every item in it that has no rate of its own.
      </QuoteHead>
      <section className="panel mt-6 p-5" aria-labelledby="add-title">
        <h2 id="add-title" className="mb-4 text-2xl">Add a category</h2>
        <GroupForm key={next} onlyNew parents={parents} group={{ id: 0, name: "", parentId: null, gstRate: "", sortOrder: next, isActive: true, items: 0, children: 0, path: "" }} />
      </section>
      <ul className="mt-6 space-y-3">
        {tree.map((g) => {
          const gst = effectiveGst(null, g);
          return (
            <li key={g.id} className={g.depth ? "ml-6 md:ml-10" : ""}>
              <details className="panel">
                <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 px-5 py-3">
                  <span className="font-semibold text-forest-deep">{g.name}{!g.isActive && <span className="ml-2 text-sm font-normal text-stone">hidden</span>}</span>
                  <span className="text-sm text-stone">{g._count.items} items · GST {gst == null ? "not set" : rateText(gst)}</span>
                </summary>
                <div className="border-t border-ivory-deep p-5"><GroupForm parents={parents} group={{ id: g.id, name: g.name, parentId: g.parentId, gstRate: g.gstRate == null ? "" : String(g.gstRate), sortOrder: g.sortOrder, isActive: g.isActive, items: g._count.items, children: g._count.children, path: g.path }} /></div>
              </details>
            </li>
          );
        })}
      </ul>
    </div>
  );
}