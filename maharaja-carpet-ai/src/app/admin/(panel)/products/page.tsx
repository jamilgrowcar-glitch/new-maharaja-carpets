import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { requireStaff, can } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatINR } from "@/lib/money";
import type { Prisma } from "@/generated/prisma/client";
import { togglePublishAction, removeDemoProductsAction } from "@/actions/admin-products";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { stackLabels } from "@/lib/stack-table";

export const metadata: Metadata = { title: "Products" };

const PAGE_SIZE = 25;
const STATUSES = { all: "All", published: "Published", draft: "Hidden", demo: "Demo listings", low: "Low or out of stock", quote: "Price on request" } as const;
type Status = keyof typeof STATUSES;

type Props = { searchParams: Promise<Record<string, string | undefined>> };

export default async function AdminProducts({ searchParams }: Props) {
  const staff = await requireStaff("products.view");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 100);
  const status: Status = sp.status && sp.status in STATUSES ? (sp.status as Status) : "all";
  const categoryId = Number(sp.category) || undefined;
  const page = Math.max(1, Number(sp.page) || 1);

  const where: Prisma.ProductWhereInput = { AND: [] };
  const and = where.AND as Prisma.ProductWhereInput[];
  if (q) and.push({ OR: [{ name: { contains: q, mode: "insensitive" as const } }, { sku: { contains: q, mode: "insensitive" as const } }, { variants: { some: { sku: { contains: q, mode: "insensitive" as const } } } }] });
  if (categoryId) and.push({ OR: [{ categoryId }, { category: { parentId: categoryId } }] });
  if (status === "published") and.push({ isPublished: true });
  if (status === "draft") and.push({ isPublished: false });
  if (status === "demo") and.push({ isDemo: true });
  if (status === "quote") and.push({ priceType: "quote" });
  if (status === "low") and.push({ priceType: "fixed", stock: { lte: db.product.fields.lowStockThreshold } });

  const [total, products, topCategories, demoCount] = await Promise.all([
    db.product.count({ where }),
    db.product.findMany({
      where,
      orderBy: [{ updatedAt: "desc" }],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true, name: true, sku: true, priceType: true, displayPricePaise: true, unit: true, stock: true, lowStockThreshold: true,
        isPublished: true, isDemo: true, isFeatured: true, slug: true,
        category: { select: { name: true } },
        images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } },
        _count: { select: { variants: true } },
      },
    }),
    db.category.findMany({ where: { parentId: null }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true } }),
    db.product.count({ where: { isDemo: true } }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const qs = (changes: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams();
    const merged = { q, status: status === "all" ? undefined : status, category: categoryId, page: undefined, ...changes };
    for (const [k, v] of Object.entries(merged)) {
      if (v === undefined || v === "") continue;
      if (k === "page" && Number(v) <= 1) continue;
      p.set(k, String(v));
    }
    const s = p.toString();
    return s ? `?${s}` : "";
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-4xl">Products</h1>
        {can(staff, "products.edit") && (
          <Link href="/admin/products/new" className="btn btn-primary btn-sm"><Plus className="size-4" aria-hidden="true" /> Add product</Link>
        )}
      </div>

      {sp.deleted && <p role="status" className="mt-4 rounded-md bg-white p-3 text-sm">Product deleted.</p>}
      {sp.removedDemo && <p role="status" className="mt-4 rounded-md bg-white p-3 text-sm">Removed {Number(sp.removedDemo)} demo products.</p>}

      {demoCount > 0 && can(staff, "products.delete") && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-md border border-gold/60 bg-white p-4 text-sm">
          <p><strong>{demoCount} demo listings</strong> are in the shop for testing. Remove them when your real products are ready.</p>
          <form action={removeDemoProductsAction}>
            <ConfirmButton className="btn btn-danger btn-sm" message={`Delete all ${demoCount} demo products and their demo brands? This cannot be undone.`}>
              Remove all demo products
            </ConfirmButton>
          </form>
        </div>
      )}

      <form className="mt-6 flex flex-wrap items-end gap-3" role="search">
        <div className="min-w-56 flex-1">
          <label htmlFor="q" className="field-label">Search</label>
          <input id="q" name="q" defaultValue={q} placeholder="Name or SKU" className="input" />
        </div>
        <div>
          <label htmlFor="status" className="field-label">Show</label>
          <select id="status" name="status" defaultValue={status} className="input">
            {Object.entries(STATUSES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="category" className="field-label">Category</label>
          <select id="category" name="category" defaultValue={categoryId ?? ""} className="input">
            <option value="">All categories</option>
            {topCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <button type="submit" className="btn btn-outline btn-sm">Apply</button>
        {(q || status !== "all" || categoryId) && <Link href="/admin/products" className="text-sm font-semibold text-forest underline-offset-4 hover:underline">Clear</Link>}
      </form>

      <p className="mt-6 text-sm text-stone">{total} {total === 1 ? "product" : "products"}</p>
      <div className="panel mt-2 stack-wrap overflow-x-auto">
        <table className="stack-table w-full text-left text-sm" style={stackLabels("", "Category", "Price", "Stock", "Status", "")}>
          <thead className="border-b border-ivory-deep text-xs uppercase tracking-wide text-stone">
            <tr>
              <th scope="col" className="px-4 py-3">Product</th>
              <th scope="col" className="px-4 py-3">Category</th>
              <th scope="col" className="px-4 py-3">Price</th>
              <th scope="col" className="px-4 py-3">Stock</th>
              <th scope="col" className="px-4 py-3">Status</th>
              <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ivory-deep">
            {products.map((p) => {
              const low = p.priceType === "fixed" && p.stock <= p.lowStockThreshold;
              return (
                <tr key={p.id} className="align-middle">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="size-11 shrink-0 overflow-hidden rounded bg-ivory-deep">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {p.images[0] && <img src={p.images[0].url} alt="" className="size-full object-cover" />}
                      </div>
                      <div>
                        <Link href={`/admin/products/${p.id}`} className="font-semibold text-forest-deep hover:underline">{p.name}</Link>
                        <p className="text-xs text-stone">
                          {p.sku}
                          {p._count.variants > 0 && ` · ${p._count.variants} options`}
                          {p.isDemo && " · Demo"}
                          {p.isFeatured && " · Featured"}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-stone">{p.category.name}</td>
                  <td className="px-4 py-3">{p.priceType === "quote" ? <span className="text-stone">On request</span> : p.displayPricePaise != null ? formatINR(p.displayPricePaise) : "Not set"}</td>
                  <td className={`px-4 py-3 ${low ? "font-semibold text-red-800" : ""}`}>{p.priceType === "quote" ? "–" : p.stock}</td>
                  <td className="px-4 py-3">
                    {can(staff, "products.edit") ? (
                      <form action={togglePublishAction}>
                        <input type="hidden" name="id" value={p.id} />
                        <button type="submit" className={`rounded-full px-2.5 py-1 text-xs font-semibold ${p.isPublished ? "bg-forest/10 text-forest" : "bg-ivory-deep text-stone"}`} title={p.isPublished ? "Click to hide from the shop" : "Click to publish"}>
                          {p.isPublished ? "Published" : "Hidden"}
                        </button>
                      </form>
                    ) : (
                      <span className="text-xs">{p.isPublished ? "Published" : "Hidden"}</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    <Link href={`/admin/products/${p.id}`} className="font-semibold text-forest hover:underline">{can(staff, "products.edit") ? "Edit" : "View"}</Link>
                    {p.isPublished && !p.isDemo && <Link href={`/product/${p.slug}`} target="_blank" className="ml-3 text-stone hover:underline">View in shop</Link>}
                  </td>
                </tr>
              );
            })}
            {products.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-stone">No products match. {can(staff, "products.edit") && <Link href="/admin/products/new" className="font-semibold text-forest underline">Add a product</Link>}</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <nav aria-label="Pages" className="mt-6 flex items-center gap-3 text-sm">
          {page > 1 && <Link href={`/admin/products${qs({ page: page - 1 })}`} className="btn btn-outline btn-sm">Previous</Link>}
          <span>Page {page} of {pages}</span>
          {page < pages && <Link href={`/admin/products${qs({ page: page + 1 })}`} className="btn btn-outline btn-sm">Next</Link>}
        </nav>
      )}
    </div>
  );
}
