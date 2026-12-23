import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { productFormLookups } from "@/lib/admin-data";
import { ProductForm, type ProductFormData } from "@/components/admin/ProductForm";

export const metadata: Metadata = { title: "Add product" };

const blank: ProductFormData = {
  name: "", slug: "", sku: "", categoryId: "", brandId: "", shortDescription: "", description: "",
  material: "", colour: "", dimensions: "", size: "", thickness: "", warranty: "", deliveryInfo: "", hsnCode: "",
  installationAvailable: false, priceType: "fixed", unit: "piece", price: "", salePrice: "", gstRate: 18, priceIncludesTax: true,
  stock: 0, lowStockThreshold: 5, isPublished: true, isFeatured: false, isDemo: false, sortOrder: 0, seoTitle: "", seoDescription: "",
  images: [], variants: [], specs: [],
};

export default async function NewProductPage() {
  await requireStaff("products.edit");
  const lookups = await productFormLookups();
  return (
    <div>
      <Link href="/admin/products" className="text-sm font-semibold text-forest hover:underline">← Products</Link>
      <h1 className="mt-2 text-4xl">Add product</h1>
      <ProductForm initial={blank} {...lookups} />
    </div>
  );
}
