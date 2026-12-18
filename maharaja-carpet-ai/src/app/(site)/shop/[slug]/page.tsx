import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";
import { WhatsAppFloat } from "@/components/layout/WhatsAppFloat";
import { ContactOptions } from "@/components/ui/ContactOptions";
import { ProductListing } from "@/components/shop/ProductListing";
import { db } from "@/lib/db";
import { categoryWithDescendants, listProducts } from "@/lib/catalog";
import { parseFilters } from "@/lib/catalog-filters";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function getCategory(slug: string) {
  return db.category.findFirst({
    where: { slug, isActive: true },
    include: {
      parent: { select: { name: true, slug: true } },
      children: { where: { isActive: true }, orderBy: { sortOrder: "asc" }, select: { name: true, slug: true } },
    },
  });
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const c = await getCategory(slug);
  if (!c) return {};
  return {
    title: c.seoTitle ?? c.name,
    description: c.seoDescription ?? (c.description || `Shop ${c.name} online.`),
    alternates: { canonical: `/shop/${c.slug}` },
  };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const category = await getCategory(slug);
  if (!category) notFound();

  const filters = parseFilters(await searchParams);
  const ids = await categoryWithDescendants(category.id);
  const result = await listProducts({ categoryIds: ids }, filters);

  const crumbs = [
    { label: "Shop Products", href: "/shop" },
    ...(category.parent ? [{ label: category.parent.name, href: `/shop/${category.parent.slug}` }] : []),
    { label: category.name },
  ];

  return (
    <>
      <WhatsAppFloat topic="range" about={category.name} />
      <PageHeader title={category.name} intro={category.description || undefined} crumbs={crumbs} />

      {category.children.length > 0 && (
        <nav aria-label={`${category.name} ranges`} className="border-b border-ivory-deep bg-white">
          <ul className="container-site flex gap-2 overflow-x-auto py-4 [scrollbar-width:thin]">
            {category.children.map((c) => (
              <li key={c.slug} className="shrink-0">
                <Link href={`/shop/${c.slug}`} className="inline-flex min-h-10 items-center rounded-pill border border-ivory-deep px-4 text-[0.9rem] hover:border-forest hover:text-forest">
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <div className="container-site py-10">
        <ProductListing
          basePath={`/shop/${category.slug}`}
          filters={filters}
          result={result}
          showCategoryFilter={category.children.length > 0}
          emptyAction={
            <div className="flex flex-col items-center gap-4">
              <Link href={`/request-a-quote?category=${category.slug}`} className="btn btn-gold">Request a Bulk Quote</Link>
              <ContactOptions topic="range" extra={category.name} />
            </div>
          }
        />
      </div>
    </>
  );
}
