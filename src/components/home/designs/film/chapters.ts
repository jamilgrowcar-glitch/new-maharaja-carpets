import type { HomeData } from "@/components/home/home-data";
import type { PhotoKey } from "../shared";

type Item = { href: string; label: string };
/** One stop of a 3D homepage. `t` is its place in the scene (scenes.ts), which stays the same when another chapter is missing. */
export type Chapter = { t: number; id: string; short: string; title: string; text: string; links: Item[]; actions: Item[]; photo: PhotoKey };

/** Takes turns between the lists, so every group is shown. */
function mix(lists: Item[][], n: number) {
  const out: Item[] = [];
  for (let i = 0; out.length < n && lists.some((l) => l.length > i); i++) for (const l of lists) if (l[i] && out.length < n && !out.some((o) => o.label === l[i].label)) out.push(l[i]);
  return out;
}

function shelves({ categories, services }: HomeData) {
  const shop = (slug: string) => categories.find((c) => c.slug === slug), work = (slug: string) => services.find((s) => s.slug === slug);
  return {
    shop, work,
    ranges: (slug: string): Item[] => shop(slug)?.children.map((c) => ({ href: `/shop/${c.slug}`, label: c.name })) ?? [],
    jobs: (slug: string): Item[] => work(slug)?.services.map((s) => ({ href: `/services/${slug}#${s.slug}`, label: s.name })) ?? [],
  };
}
const start = ({ t }: HomeData, photo: PhotoKey): Chapter => ({ t: 0, id: "start", short: "Start", title: t("home.heroTitle"), text: t("home.heroText"), links: [], actions: [{ href: "/request-a-quote", label: "Get a Free Quote" }, { href: "#all-services", label: "See all services" }], photo });

/**
 * The chapters of the room, the house, the doors and the turntable: every product category and every service category,
 * in the order of the business. What is switched off in the admin panel has no chapter.
 */
export function chapters(d: HomeData): Chapter[] {
  const { t, pair } = d, { shop, work, ranges, jobs } = shelves(d), out: Chapter[] = [start(d, "carpetRoom")];
  const product = (n: number, slug: string, short: string, photo: PhotoKey, second: Item) => {
    const c = shop(slug);
    if (c) out.push({ t: n, id: slug, short, title: c.name, text: c.description ?? "", links: ranges(slug).slice(0, 10), actions: [{ href: `/shop/${slug}`, label: `See all ${c.children.length} ranges` }, second], photo });
  };
  const fitting = work("flooring-blinds-carpets") ? { href: "/services/flooring-blinds-carpets", label: "Book fitting" } : { href: "/request-a-quote", label: "Ask for a quote" };
  product(1, "flooring", "Flooring", "wood", fitting);
  product(2, "curtains-blinds", "Curtains and blinds", "windowBlind", fitting);
  product(3, "carpets-rugs", "Carpets and rugs", "carpetRoom", fitting);
  product(4, "artificial-grass", "Artificial grass", "grass", { href: "/request-a-quote", label: "Ask for a quote" });

  const interiors = [ranges("wallpaper-wall-decor"), jobs("installation-services"), ranges("more-for-interiors")];
  if (interiors.some((l) => l.length)) out.push({
    t: 5, id: "interiors", short: "Interiors", ...pair("home.solution2"), links: mix(interiors, 10), photo: "panel",
    actions: [shop("wallpaper-wall-decor") && { href: "/shop/wallpaper-wall-decor", label: "Shop wall decor" }, work("installation-services") && { href: "/services/installation-services", label: "Book installation" }].filter((x) => !!x),
  });
  const office = shop("office-furniture"), home = shop("home-furniture"), first = office ?? home;
  if (first) out.push({
    t: 6, id: "furniture", short: "Furniture", title: office && home ? "Office and home furniture" : first.name, text: [office, home].map((c) => c?.description).filter(Boolean).join(" "), photo: "sofa",
    links: mix([ranges("home-furniture"), ranges("office-furniture")], 10),
    actions: [home && { href: "/shop/home-furniture", label: "Shop home" }, office && { href: "/shop/office-furniture", label: "Shop office" }].filter((x) => !!x),
  });
  const repair = work("furniture-repair");
  if (repair) out.push({ t: 7, id: repair.slug, short: "Furniture repair", title: repair.name, text: repair.summary ?? "", links: jobs(repair.slug).slice(0, 10), photo: "leather", actions: [{ href: "/services/furniture-repair", label: `See all ${repair.services.length} repairs` }, { href: "/book-a-service", label: "Book a repair" }] });
  if (d.cleaning.length) out.push({
    t: 8, id: "cleaning", short: "Cleaning", title: t("home.cleaningTitle"), text: t("home.cleaningText"), photo: "clean",
    links: [...d.cleaning.map((c) => ({ href: `/services/${c.slug}`, label: c.name })), ...mix(d.cleaning.map((c) => jobs(c.slug)), 5)].slice(0, 10),
    actions: [{ href: "/book-a-service", label: "Book a cleaning" }, { href: "/services#div-cleaning", label: "All cleaning" }],
  });
  out.push({ t: 9, id: "quote", short: "Your quote", title: t("home.quoteTitle"), text: t("home.quoteText"), links: [], photo: "orangeRoom", actions: [{ href: "/request-a-quote", label: "Request a Quote" }, { href: "/book-a-service", label: "Book a Service" }] });
  return out;
}

/** The chapters of the carpet film: the floor, the interior work, the wool, the furnished room. */
export function carpetChapters(d: HomeData): Chapter[] {
  const { pair } = d, { shop, work, ranges, jobs } = shelves(d), out: Chapter[] = [start(d, "carpetRoom")], rugs = shop("carpets-rugs");
  const names = (slugs: string[]) => slugs.flatMap((s) => { const c = shop(s); return c ? [{ href: `/shop/${s}`, label: c.name }] : []; });
  out.push({ t: 1, id: "floors", short: "Floors and windows", ...pair("home.solution1"), links: [...names(["flooring", "curtains-blinds", "carpets-rugs", "artificial-grass"]), ...mix([ranges("flooring"), ranges("curtains-blinds"), ranges("artificial-grass")], 6)], photo: "wood", actions: [{ href: "/collections/flooring-carpets", label: "Shop floors" }, { href: "/request-a-quote", label: "Ask for a quote" }] });
  out.push({ t: 2, id: "interiors", short: "Interiors", ...pair("home.solution2"), links: mix([jobs("installation-services"), ranges("wallpaper-wall-decor"), ranges("more-for-interiors")], 10), photo: "panel", actions: [{ href: "/services/installation-services", label: "Book installation" }, { href: "/collections/wallpaper-interiors", label: "Shop wall decor" }] });
  if (rugs) out.push({ t: 3, id: "carpets", short: "Carpets and rugs", title: rugs.name, text: rugs.description ?? "", links: ranges("carpets-rugs").slice(0, 10), photo: "pattern", actions: [{ href: "/shop/carpets-rugs", label: `See all ${rugs.children.length} ranges` }, { href: "#hold", label: "Turn one in 3D" }] });
  out.push({
    t: 4, id: "room", short: "Furniture", ...pair("home.solution3"), photo: "sofa",
    actions: [shop("home-furniture") ? { href: "/shop/home-furniture", label: "Shop furniture" } : { href: "/request-a-quote", label: "Get a Free Quote" }, { href: "/book-a-service", label: "Book a Service" }],
    links: [...names(["home-furniture", "office-furniture"]), ...mix([ranges("home-furniture"), jobs("furniture-repair"), ranges("office-furniture")], work("furniture-repair") ? 7 : 8), ...(d.cleaning.length ? [{ href: "/services#div-cleaning", label: "Cleaning services" }] : [])],
  });
  return out;
}