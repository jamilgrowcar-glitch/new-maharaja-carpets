import { siteAddress } from "@/lib/site-address";
import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { FOR_SALE } from "@/lib/for-sale";
import { getContent } from "@/lib/content";
import { POLICIES, SEO_PAGES } from "@/lib/content-defs";
import { collections } from "@/lib/navigation";
import { getSiteSettings } from "@/lib/settings";
import { getLiveCampaigns } from "@/lib/campaigns";

// Built fresh from the database so new products appear without rebuilding the site.
export const dynamic = "force-dynamic";

/** /sitemap.xml: every public page that search engines may list. Demo products, ranges without products and unwritten policies are left out. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!(await getSiteSettings()).allowIndexing) return [];
  const base = siteAddress();
  const [t, products, categories, services, projects, campaigns] = await Promise.all([
    getContent(),
    db.product.findMany({ where: FOR_SALE, select: { slug: true, updatedAt: true } }),
    db.category.findMany({ where: { isActive: true, OR: [{ parentId: null }, { parent: { isActive: true }, products: { some: FOR_SALE } }] }, select: { slug: true, updatedAt: true } }),
    db.serviceCategory.findMany({ where: { isActive: true }, select: { slug: true, updatedAt: true } }),
    db.project.findMany({ where: { isPublished: true }, select: { slug: true, updatedAt: true } }),
    getLiveCampaigns(),
  ]);
  const rows = (prefix: string, list: { slug: string; updatedAt: Date }[]) => list.map((x) => ({ url: `${base}${prefix}${x.slug}`, lastModified: x.updatedAt }));
  return [
    ...Object.values(SEO_PAGES).map((p) => ({ url: p.path === "/" ? base : base + p.path })),
    ...Object.keys(collections).map((k) => ({ url: `${base}/collections/${k}` })),
    ...rows("/shop/", categories),
    ...rows("/services/", services),
    ...rows("/product/", products),
    ...rows("/projects/", projects),
    ...(campaigns.length ? [{ url: `${base}/offers` }] : []),
    ...rows("/offers/", campaigns),
    ...Object.keys(POLICIES).filter((k) => t(`policy.${k}`)).map((k) => ({ url: `${base}/policies/${k}` })),
  ];
}