import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { CategoryForm } from "@/components/admin/CategoryForm";
import { SavedNote } from "@/components/admin/SavedNote";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { deleteCategoryAction } from "@/actions/admin-catalog";

export const metadata: Metadata = { title: "Edit category" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; blocked?: string }> };

export default async function EditCategory({ params, searchParams }: Props) {
  await requireStaff("categories.edit");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const sp = await searchParams;
  const [c, parents] = await Promise.all([
    db.category.findUnique({ where: { id }, include: { _count: { select: { products: true, children: true } } } }),
    db.category.findMany({ where: { parentId: null }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
  ]);
  if (!c) notFound();
  const canDelete = c._count.products === 0 && c._count.children === 0;

  return (
    <div>
      <Link href="/admin/categories" className="text-sm font-semibold text-forest hover:underline">← Categories</Link>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-4xl">{c.name}</h1>
        {c.isActive && <Link href={`/shop/${c.slug}`} target="_blank" className="btn btn-outline btn-sm">View in shop</Link>}
      </div>
      <p className="mt-1 text-sm text-stone">{c._count.products} products, {c._count.children} sub-categories</p>
      {sp.saved && <SavedNote stamp={sp.saved}>Saved.</SavedNote>}
      {sp.blocked && <p role="alert" className="mt-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-900">This category still has products or sub-categories. Move them first.</p>}

      <div className="panel mt-6 p-6">
        <CategoryForm
          key={c.updatedAt.getTime()}
          initial={{
            id: c.id, name: c.name, slug: c.slug, parentId: c.parentId ?? "", description: c.description, sortOrder: c.sortOrder,
            isActive: c.isActive, showInNav: c.showInNav, seoTitle: c.seoTitle ?? "", seoDescription: c.seoDescription ?? "",
          }}
          parents={parents}
        />
      </div>

      <section className="panel mt-8 p-6">
        <h2 className="text-2xl">Delete category</h2>
        {canDelete ? (
          <form action={deleteCategoryAction} className="mt-3">
            <input type="hidden" name="id" value={c.id} />
            <ConfirmButton className="btn btn-danger btn-sm" message={`Delete the category “${c.name}”?`}>Delete category</ConfirmButton>
          </form>
        ) : (
          <p className="mt-1 text-sm text-stone">Only empty categories can be deleted. Move its products and sub-categories first, or untick “Visible on the website” to hide it.</p>
        )}
      </section>
    </div>
  );
}
