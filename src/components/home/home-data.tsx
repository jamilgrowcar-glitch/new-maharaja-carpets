import "server-only";
import { ProductCard } from "@/components/shop/ProductCard";
import { getCategoryTree, getServiceTree } from "@/lib/navigation";
import { getSiteSettings } from "@/lib/settings";
import { getPageText } from "@/lib/content";
import { productsForCategories, cardSelect } from "@/lib/catalog";
import { getLiveCampaigns } from "@/lib/campaigns";
import { db } from "@/lib/db";
import { whatsappLink } from "@/lib/whatsapp";
import { FOR_SALE } from "@/lib/for-sale";

/** Collections shown as tabs on the homepage, in the order of the business: flooring, blinds and carpets first, furniture last. */
const collectionTabs = [
  { key: "floor", label: "Flooring and carpets", slugs: ["flooring", "carpets-rugs"], href: "/collections/flooring-carpets", linkLabel: "Shop flooring and carpets" },
  { key: "window", label: "Curtains and blinds", slugs: ["curtains-blinds"], href: "/shop/curtains-blinds", linkLabel: "Shop curtains and blinds" },
  { key: "grass", label: "Artificial grass and green walls", slugs: ["artificial-grass"], href: "/shop/artificial-grass", linkLabel: "Shop artificial grass" },
  { key: "wall", label: "Wallpaper and wall decor", slugs: ["wallpaper-wall-decor"], href: "/shop/wallpaper-wall-decor", linkLabel: "Shop wallpaper and panels" },
  { key: "office", label: "Office furniture", slugs: ["office-furniture"], href: "/shop/office-furniture", linkLabel: "Shop office furniture" },
  { key: "home", label: "Sofas and home furniture", slugs: ["home-furniture"], href: "/shop/home-furniture", linkLabel: "Shop home furniture" },
];

/** Everything the homepage shows. The same for every website design. */
export async function getHomeData() {
  // Texts are edited in Admin > Website content.
  const t = await getPageText();
  const pair = (key: string) => ({ title: t(`${key}.title`), text: t(`${key}.text`) });
  const campaigns = (await getLiveCampaigns()).filter((c) => c.showOnHome);
  const [categories, services, settings, picked, faqs, ...rails] = await Promise.all([
    getCategoryTree(),
    getServiceTree(),
    getSiteSettings(),
    db.product.findMany({
      where: { ...FOR_SALE, isFeatured: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      take: 8,
      select: { ...cardSelect, category: { select: { name: true, sortOrder: true, parent: { select: { sortOrder: true } } } } },
    }),
    db.faq.findMany({ where: { isActive: true, topic: "home" }, orderBy: { sortOrder: "asc" } }),
    ...collectionTabs.map((tab) => productsForCategories(tab.slugs, 4)),
  ]);
  // Shown in the order of the main categories: flooring, blinds and carpets first. Within a category the admin's order stays.
  const rank = (p: (typeof picked)[number]) => p.category.parent?.sortOrder ?? p.category.sortOrder;
  const featured = picked.toSorted((a, b) => rank(a) - rank(b));
  const tabs = collectionTabs
    .map((tab, i) => ({ ...tab, products: rails[i] }))
    .filter((tab) => tab.products.length > 0)
    .map((tab) => ({
      key: tab.key,
      label: tab.label,
      href: tab.href,
      linkLabel: tab.linkLabel,
      content: (
        <ul className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 md:gap-x-6">
          {tab.products.map((p) => (
            <li key={p.id}><ProductCard product={p} /></li>
          ))}
        </ul>
      ),
    }));
  return {
    t, pair, campaigns, categories, services, settings, featured, faqs, tabs,
    wa: whatsappLink(settings, "quote"),
    cleaning: services.filter((s) => s.division === "cleaning"),
  };
}

export type HomeData = Awaited<ReturnType<typeof getHomeData>>;
