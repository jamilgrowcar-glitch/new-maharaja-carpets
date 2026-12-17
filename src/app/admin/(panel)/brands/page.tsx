import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { BrandForm } from "@/components/admin/BrandForm";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { deleteBrandAction } from "@/actions/admin-catalog";

export const metadata: Metadata = { title: "Brands" };

type Props = { searchParams: Promise<{ deleted?: string }> };

export default async function AdminBrands({ searchParams }: Props) {
  await requireStaff("brands.edit");
  const sp = await searchParams;
  const brands = await db.brand.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { products: true } } } });

  return (
    <div>
      <h1 className="text-4xl">Brands</h1>
      <p className="mt-1 text-stone">Brands appear as a filter in the shop and on product pages.</p>
      {sp.deleted && <p role="status" className="mt-4 rounded-md bg-white p-3 text-sm">Brand deleted.</p>}

      <div className="panel mt-6 p-6">
        <BrandForm />
      </div>

      <ul className="mt-8 space-y-3">
        {brands.map((b) => (
          <li key={b.id} className="panel p-5">
            <p className="mb-3 text-sm text-stone">{b._count.products} products</p>
            <BrandForm key={b.updatedAt.getTime()} initial={{ id: b.id, name: b.name, slug: b.slug, isActive: b.isActive }} />
            <form action={deleteBrandAction} className="mt-3">
              <input type="hidden" name="id" value={b.id} />
              <ConfirmButton
                className="text-sm text-red-800 hover:underline"
                message={b._count.products ? `Delete “${b.name}”? Its ${b._count.products} products will stay but show no brand.` : `Delete “${b.name}”?`}
              >
                Delete brand
              </ConfirmButton>
            </form>
          </li>
        ))}
        {brands.length === 0 && <li className="text-stone">No brands yet.</li>}
      </ul>
    </div>
  );
}
