import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { CategoryForm } from "@/components/admin/CategoryForm";

export const metadata: Metadata = { title: "Categories" };

type Props = { searchParams: Promise<{ created?: string; deleted?: string }> };

export default async function AdminCategories({ searchParams }: Props) {
  await requireStaff("categories.edit");
  const sp = await searchParams;
  const tops = await db.category.findMany({
    where: { parentId: null },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      _count: { select: { products: true } },
      children: { orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { _count: { select: { products: true } } } },
    },
  });

  return (
    <div>
      <h1 className="text-4xl">Categories</h1>
      {sp.created && <p role="status" className="mt-4 rounded-md bg-white p-3 text-sm">Category added.</p>}
      {sp.deleted && <p role="status" className="mt-4 rounded-md bg-white p-3 text-sm">Category deleted.</p>}

      <details className="panel mt-6 p-6">
        <summary className="cursor-pointer font-display text-2xl font-semibold text-forest-deep">Add a category</summary>
        <div className="mt-4">
          <CategoryForm
            initial={{ name: "", slug: "", parentId: "", description: "", sortOrder: 0, isActive: true, showInNav: false, seoTitle: "", seoDescription: "" }}
            parents={tops.map((t) => ({ id: t.id, name: t.name }))}
          />
        </div>
      </details>

      <div className="mt-8 space-y-4">
        {tops.map((t) => {
          const total = t._count.products + t.children.reduce((s, c) => s + c._count.products, 0);
          return (
            <section key={t.id} className="panel p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h2 className="font-display text-2xl">
                  <Link href={`/admin/categories/${t.id}`} className="hover:text-forest hover:underline">{t.name}</Link>
                  {!t.isActive && <span className="ml-2 font-sans text-xs text-stone">(hidden)</span>}
                  {t.showInNav && <span className="ml-2 font-sans text-xs text-gold-ink">In main menu</span>}
                </h2>
                <p className="text-sm text-stone">{total} products · /shop/{t.slug}</p>
              </div>
              {t.children.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-2">
                  {t.children.map((c) => (
                    <li key={c.id}>
                      <Link href={`/admin/categories/${c.id}`} className={`inline-block rounded-full border px-3 py-1 text-sm hover:border-forest ${c.isActive ? "border-ivory-deep" : "border-dashed border-stone/40 text-stone"}`}>
                        {c.name} <span className="text-stone">({c._count.products})</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
