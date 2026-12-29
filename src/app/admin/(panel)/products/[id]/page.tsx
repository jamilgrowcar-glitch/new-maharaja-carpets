import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff, can } from "@/lib/auth";
import { db } from "@/lib/db";
import { paiseToRupeesInput } from "@/lib/money";
import { productFormLookups } from "@/lib/admin-data";
import { ProductForm, type ProductFormData } from "@/components/admin/ProductForm";
import { SavedNote } from "@/components/admin/SavedNote";
import { ConfirmButton } from "@/components/admin/ConfirmButton";
import { deleteProductAction } from "@/actions/admin-products";

export const metadata: Metadata = { title: "Edit product" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> };

export default async function EditProductPage({ params, searchParams }: Props) {
  const staff = await requireStaff("products.view");
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const { saved } = await searchParams;

  const [p, lookups] = await Promise.all([
    db.product.findUnique({
      where: { id },
      include: {
        images: { orderBy: { sortOrder: "asc" } },
        variants: { orderBy: { sortOrder: "asc" } },
        specs: { orderBy: { sortOrder: "asc" } },
      },
    }),
    productFormLookups(),
  ]);
  if (!p) notFound();

  const initial: ProductFormData = {
    id: p.id,
    name: p.name,
    slug: p.slug,
    sku: p.sku,
    categoryId: p.categoryId,
    brandId: p.brandId ?? "",
    shortDescription: p.shortDescription,
    description: p.description,
    material: p.material,
    colour: p.colour,
    dimensions: p.dimensions,
    size: p.size,
    thickness: p.thickness,
    warranty: p.warranty,
    deliveryInfo: p.deliveryInfo,
    hsnCode: p.hsnCode,
    installationAvailable: p.installationAvailable,
    priceType: p.priceType === "quote" ? "quote" : "fixed",
    unit: p.unit,
    price: paiseToRupeesInput(p.pricePaise),
    salePrice: paiseToRupeesInput(p.salePricePaise),
    gstRate: p.gstRate,
    priceIncludesTax: p.priceIncludesTax,
    stock: p.stock,
    lowStockThreshold: p.lowStockThreshold,
    isPublished: p.isPublished,
    isFeatured: p.isFeatured,
    isDemo: p.isDemo,
    sortOrder: p.sortOrder,
    seoTitle: p.seoTitle ?? "",
    seoDescription: p.seoDescription ?? "",
    images: p.images.map((i) => ({ id: i.id, url: i.url, alt: i.alt })),
    variants: p.variants.map((v) => ({
      id: v.id, name: v.name, sku: v.sku, colour: v.colour, size: v.size,
      price: paiseToRupeesInput(v.pricePaise), salePrice: paiseToRupeesInput(v.salePricePaise), stock: v.stock, loadedStock: v.stock, isActive: v.isActive,
    })),
    specs: p.specs.map((s) => ({ label: s.label, value: s.value })),
  };
  const editable = can(staff, "products.edit");

  return (
    <div>
      <Link href="/admin/products" className="text-sm font-semibold text-forest hover:underline">← Products</Link>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-4xl">{editable ? "Edit product" : "View product"}</h1>
        {p.isPublished && !p.isDemo && <Link href={`/product/${p.slug}`} target="_blank" className="btn btn-outline btn-sm">View in shop</Link>}
      </div>
      {saved && <SavedNote stamp={saved}>Saved.</SavedNote>}

      {/* key: remount with fresh data after each save */}
      <ProductForm key={p.updatedAt.getTime()} initial={initial} {...lookups} readOnly={!editable} />

      {can(staff, "products.delete") && (
        <section className="panel mt-10 border-red-200 p-6">
          <h2 className="text-2xl">Delete product</h2>
          <p className="mt-1 text-sm text-stone">Removes the product, its options and photos, and takes it out of shoppers’ carts. This cannot be undone. To keep it but hide it, untick “Show in the shop” instead.</p>
          <form action={deleteProductAction} className="mt-4">
            <input type="hidden" name="id" value={p.id} />
            <ConfirmButton className="btn btn-danger btn-sm" message={`Delete “${p.name}” permanently?`}>Delete product</ConfirmButton>
          </form>
        </section>
      )}
    </div>
  );
}
