import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/PageHeader";
import { productCategoryIcon, fallbackIcon } from "@/components/home/categoryIcons";
import { withCity } from "@/lib/seo";
import { getSiteSettings } from "@/lib/settings";
import { collections, getCategoryTree, type CollectionKey } from "@/lib/navigation";

type Props = { params: Promise<{ key: string }> };

const isKey = (k: string): k is CollectionKey => k in collections;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { key } = await params;
  if (!isKey(key)) return {};
  return { title: withCity(collections[key].title, await getSiteSettings()), description: collections[key].intro, alternates: { canonical: `/collections/${key}` } };
}

export default async function CollectionPage({ params }: Props) {
  const { key } = await params;
  if (!isKey(key)) notFound();
  const collection = collections[key];
  const all = await getCategoryTree();
  const categories = collection.categorySlugs
    .map((slug) => all.find((c) => c.slug === slug))
    .filter((c) => c !== undefined);

  return (
    <>
      <PageHeader title={collection.title} intro={collection.intro} crumbs={[{ label: collection.title }]} />
      <div className="container-site grid gap-10 py-14 lg:grid-cols-3">
        {categories.map((c) => {
          const Icon = productCategoryIcon[c.slug] ?? fallbackIcon;
          return (
            <section key={c.slug} className="rounded-card border border-ivory-deep bg-white p-7">
              <Icon className="size-8 text-gold" strokeWidth={1.4} aria-hidden="true" />
              <h2 className="mt-5 text-3xl">
                <Link href={`/shop/${c.slug}`} className="hover:text-forest">{c.name}</Link>
              </h2>
              <p className="mt-2 text-[0.95rem] text-stone">{c.description}</p>
              <ul className="mt-5 space-y-1.5">
                {c.children.map((s) => (
                  <li key={s.slug}>
                    <Link href={`/shop/${s.slug}`} className="text-[0.93rem] hover:text-forest hover:underline underline-offset-4">{s.name}</Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}
