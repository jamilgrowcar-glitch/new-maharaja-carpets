import type { Metadata } from "next";
import { inCity } from "@/lib/seo";
import Link from "next/link";
import { siteAddress } from "@/lib/site-address";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSeoOverrides } from "@/lib/content";
import { SEO_PAGES, type SeoPage } from "@/lib/content-defs";
import { getSiteSettings, homeTitle } from "@/lib/settings";
import { SeoPagesForm, SeoSettingsForm } from "@/components/admin/ContentForms";

export const metadata: Metadata = { title: "SEO" };

export default async function SeoAdmin() {
  await requireStaff("seo.edit");
  const [s, get, products, productsMissing, demo, categories, categoriesMissing, services, servicesMissing, imagesMissing] = await Promise.all([
    getSiteSettings(),
    getSeoOverrides(),
    db.product.count({ where: { isPublished: true, isDemo: false } }),
    db.product.count({ where: { isPublished: true, isDemo: false, shortDescription: "", OR: [{ seoDescription: null }, { seoDescription: "" }] } }),
    db.product.count({ where: { isPublished: true, isDemo: true } }),
    db.category.count({ where: { isActive: true } }),
    db.category.count({ where: { isActive: true, description: "", OR: [{ seoDescription: null }, { seoDescription: "" }] } }),
    db.serviceCategory.count({ where: { isActive: true } }),
    db.serviceCategory.count({ where: { isActive: true, summary: "", OR: [{ seoDescription: null }, { seoDescription: "" }] } }),
    db.productImage.count({ where: { alt: "", product: { isPublished: true } } }),
  ]);
  const site = siteAddress();
  const local = !site || /localhost|127\.0\.0\.1/.test(site);
  const fill = (x: string) => x.replaceAll("{brand}", () => s.brandName).replaceAll("{inCity}", () => inCity(s));
  const pages = (Object.keys(SEO_PAGES) as SeoPage[]).map((id) => {
    const d = SEO_PAGES[id];
    return { id, label: d.label, path: d.path, ...get(id), standardTitle: fill(d.title) || homeTitle(s), standardDescription: fill(d.description) };
  });
  const checks: [string, string, boolean][] = [
    ["Website address", local ? "Set NEXT_PUBLIC_SITE_URL in .env to your real address when you go live" : site, !local],
    ["Listing in search engines", s.allowIndexing ? "Allowed" : "Switched off below", s.allowIndexing],
    ["Products with a description", `${products - productsMissing} of ${products}`, productsMissing === 0],
    ["Demo products", demo ? `${demo} in admin, hidden from customers` : "None", demo === 0],
    ["Categories with a description", `${categories - categoriesMissing} of ${categories}`, categoriesMissing === 0],
    ["Service pages with a summary", `${services - servicesMissing} of ${services}`, servicesMissing === 0],
    ["Product photos without a description", String(imagesMissing), imagesMissing === 0],
  ];
  return (
    <div>
      <h1 className="text-4xl">SEO</h1>
      <p className="mt-1 text-stone">How your pages appear in Google and other search engines. Titles for a product, category or service are edited on its own screen.</p>
      <section className="panel mt-6 p-6" aria-labelledby="ck-title">
        <h2 id="ck-title" className="text-2xl">Check</h2>
        <dl className="mt-3 space-y-2 text-sm">
          {checks.map(([label, text, ok]) => (
            <div key={label} className="grid gap-1 sm:grid-cols-[17rem_1fr]">
              <dt className="font-semibold">{label}</dt>
              <dd className={ok ? "text-forest" : "text-gold-ink"}>{ok ? "✓ " : "! "}{text}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-sm text-stone">
          Made automatically: <Link href="/sitemap.xml" target="_blank" prefetch={false} className="text-forest underline">sitemap.xml</Link> and <Link href="/robots.txt" target="_blank" prefetch={false} className="text-forest underline">robots.txt</Link>.
        </p>
      </section>
      <section className="panel mt-6 p-6" aria-labelledby="se-title">
        <h2 id="se-title" className="text-2xl">Search engine settings</h2>
        <div className="mt-4 max-w-2xl"><SeoSettingsForm values={{ allowIndexing: s.allowIndexing, defaultMetaDescription: s.defaultMetaDescription, googleVerification: s.googleVerification }} /></div>
      </section>
      <section className="panel mt-6 p-6" aria-labelledby="pg-title">
        <h2 id="pg-title" className="text-2xl">Main pages</h2>
        <p className="mb-5 mt-1 text-sm text-stone">The grey text is used until you write your own. Keep titles to about 60 characters and descriptions to about 155.</p>
        <SeoPagesForm pages={pages} />
      </section>
    </div>
  );
}