import type { Metadata } from "next";
import Link from "next/link";
import { pageMeta } from "@/lib/content";
import { PageHeader } from "@/components/ui/PageHeader";
import { CategoryTiles } from "@/components/shop/CategoryTiles";
import { ProductListing } from "@/components/shop/ProductListing";
import { productCategoryIcon, fallbackIcon } from "@/components/home/categoryIcons";
import { getCategoryTree } from "@/lib/navigation";
import { listProducts } from "@/lib/catalog";
import { parseFilters } from "@/lib/catalog-filters";

export const generateMetadata = (): Promise<Metadata> => pageMeta("shop");

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function ShopPage({ searchParams }: Props) {
  const filters = parseFilters(await searchParams);
  const [categories, result] = await Promise.all([getCategoryTree(), listProducts({}, filters)]);

  return (
    <>
      <PageHeader
        title="Shop products"
        intro="Furniture, flooring and interior products for homes, offices, hotels and commercial spaces."
        crumbs={[{ label: "Shop Products" }]}
      />

      <CategoryTiles
        label="Product categories"
        items={categories.map((c) => {
          const Icon = productCategoryIcon[c.slug] ?? fallbackIcon;
          return { name: c.name, slug: c.slug, icon: <Icon className="size-4 text-gold" strokeWidth={1.6} aria-hidden="true" /> };
        })}
      />

      <div className="container-site py-10">
        <ProductListing basePath="/shop" filters={filters} result={result} emptyAction={<Link href="/request-a-quote" className="btn btn-primary">Request a quotation</Link>} />
      </div>
    </>
  );
}
