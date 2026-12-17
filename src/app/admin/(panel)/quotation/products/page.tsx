import type { Metadata } from "next";
import Link from "next/link";
import { Download, FolderTree, Plus, Upload } from "lucide-react";
import { can, requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatINR } from "@/lib/money";
import { BASE, rateText } from "@/lib/quotation/labels";
import { effectiveGst, groupTree } from "@/lib/quotation/master";
import { stackLabels } from "@/lib/stack-table";
import { Notice, QuoteHead } from "@/components/quotation/Bits";

export const metadata: Metadata = { title: "Product & Services Master" };

export default async function Products({ searchParams }: { searchParams: Promise<{ q?: string; group?: string; archived?: string; deleted?: string }> }) {
  const staff = await requireStaff("quotations.master");
  const sp = await searchParams;
  const tree = groupTree(await db.quoteGroup.findMany());
  const group = tree.find((g) => String(g.id) === sp.group);
  const words = (sp.q ?? "").trim().split(/\s+/).filter(Boolean).slice(0, 6);
  const items = await db.quoteCatalogItem.findMany({
    where: {
      isActive: sp.archived !== "1",
      ...(group ? { groupId: { in: tree.filter((g) => g.id === group.id || g.parentId === group.id).map((g) => g.id) } } : {}),
      AND: words.map((w) => ({ OR: [{ name: { contains: w, mode: "insensitive" as const } }, { description: { contains: w, mode: "insensitive" as const } }, { hsnSac: { contains: w, mode: "insensitive" as const } }] })),
    },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
  });
  const cost = can(staff, "quotations.cost");
  const noGst = items.filter((i) => effectiveGst(i.gstRate, tree.find((g) => g.id === i.groupId)!) == null).length;
  const shown = tree.map((g) => ({ g, items: items.filter((i) => i.groupId === g.id) })).filter((x) => x.items.length);
  const heads = ["Name", "Type", "Unit", "GST", "Price"];
  return (
    <div>
      <QuoteHead
        title="Product & Services Master"
        actions={<>
          <Link href={`${BASE}/products/new${group ? `?group=${group.id}` : ""}`} className="btn btn-primary btn-sm"><Plus className="size-4" aria-hidden="true" /> Add product or service</Link>
          <Link href={`${BASE}/products/categories`} className="btn btn-outline btn-sm"><FolderTree className="size-4" aria-hidden="true" /> Categories</Link>
          <Link href={`${BASE}/products/import`} className="btn btn-outline btn-sm"><Upload className="size-4" aria-hidden="true" /> Import</Link>
          <a href={`${BASE}/export/products`} download className="btn btn-outline btn-sm"><Download className="size-4" aria-hidden="true" /> Excel</a>
          <a href={`${BASE}/export/products?as=csv`} download className="btn btn-outline btn-sm"><Download className="size-4" aria-hidden="true" /> CSV</a>
        </>}
      >
        What you can choose on a quotation. Separate from the products in the online shop.
      </QuoteHead>
      {sp.deleted && <Notice>“{sp.deleted}” deleted.</Notice>}
      {noGst > 0 && sp.archived !== "1" && !words.length && <Notice tone="warn">{noGst} of these {items.length} have no GST rate yet. Ask your accountant for the right rates, then <Link href={`${BASE}/products/categories`} className="font-semibold underline underline-offset-4">set them per category</Link>. Until then the rate is chosen on each quotation.</Notice>}
      <form role="search" className="my-6 grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1.2fr)_minmax(0,0.8fr)_auto]">
        <div><label htmlFor="pq" className="field-label">Search</label><input id="pq" name="q" type="search" defaultValue={sp.q} className="input" /></div>
        <div><label htmlFor="pg" className="field-label">Category</label><select id="pg" name="group" defaultValue={sp.group ?? ""} className="input"><option value="">All categories</option>{tree.map((g) => <option key={g.id} value={g.id}>{g.path}</option>)}</select></div>
        <div><label htmlFor="pa" className="field-label">Show</label><select id="pa" name="archived" defaultValue={sp.archived ?? ""} className="input"><option value="">Active</option><option value="1">Archived</option></select></div>
        <button type="submit" className="btn btn-primary btn-sm">Search</button>
      </form>
      <p className="mb-3 text-sm text-stone" role="status">{items.length} {items.length === 1 ? "product or service" : "products and services"}</p>
      {shown.length === 0 && <p className="panel p-10 text-center text-stone">Nothing found. Change the search, or add a product.</p>}
      <div className="space-y-6">
        {shown.map(({ g, items: list }) => (
          <section key={g.id} className="panel stack-wrap overflow-x-auto" aria-labelledby={`grp-${g.id}`}>
            <h2 id={`grp-${g.id}`} className="border-b border-ivory-deep bg-ivory px-4 py-3 text-xl">{g.path} <span className="font-sans text-sm font-normal text-stone">{list.length}{!g.isActive || !g.top.isActive ? ", category hidden" : ""}</span></h2>
            <table className="stack-table w-full table-fixed text-left text-sm" style={stackLabels("", ...heads.slice(1), ...(cost ? ["Purchase cost"] : []))}>
              <thead className="border-b border-ivory-deep text-xs uppercase tracking-wide text-stone"><tr><th scope="col" className="w-2/5 px-4 py-2">Name</th>{[...heads.slice(1), ...(cost ? ["Cost"] : [])].map((h) => <th key={h} scope="col" className="px-4 py-2">{h}</th>)}</tr></thead>
              <tbody className="divide-y divide-ivory-deep">
                {list.map((i) => {
                  const gst = effectiveGst(i.gstRate, g);
                  return (
                    <tr key={i.id}>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-3">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          {i.imageFile && <img src={`${BASE}/file/${i.imageFile}`} alt="" loading="lazy" className="size-10 shrink-0 rounded object-cover" />}
                          <div className="min-w-0"><Link href={`${BASE}/products/${i.id}`} className="font-semibold text-forest underline-offset-4 hover:underline">{i.name}</Link><span className="block truncate text-xs text-stone">{i.description}</span></div>
                        </div>
                      </td>
                      <td className="px-4 py-2.5">{i.kind === "service" ? "Service" : "Goods"}</td>
                      <td className="px-4 py-2.5">{i.unit}</td>
                      <td className="px-4 py-2.5">{gst == null ? <span className="text-stone">Not set</span> : <>{rateText(gst)}{i.gstRate == null && <span className="block text-xs text-stone">from category</span>}</>}</td>
                      <td className="px-4 py-2.5 tabular-nums">{i.pricePaise == null ? <span className="text-stone">Not set</span> : formatINR(i.pricePaise)}</td>
                      {cost && <td className="px-4 py-2.5 tabular-nums">{i.costPaise == null ? <span className="text-stone">Not set</span> : formatINR(i.costPaise)}</td>}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        ))}
      </div>
    </div>
  );
}