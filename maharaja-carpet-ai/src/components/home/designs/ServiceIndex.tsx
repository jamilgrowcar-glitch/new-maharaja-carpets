import Link from "next/link";
import type { HomeData } from "@/components/home/home-data";
import { categoryPhoto, Photo, type PhotoKey } from "./shared";

const SERVICE_PHOTO: Record<string, PhotoKey> = {
  "flooring-blinds-carpets": "woodRoom", "installation-services": "panelRoom", "furniture-repair": "leather", "home-deep-cleaning": "clean",
  "office-commercial-cleaning": "office", "sofa-cleaning": "sofa", "carpet-cleaning": "pattern", "mattress-upholstery-cleaning": "bedroom",
};
type Entry = { key: string; href: string; name: string; text: string | null; photo: PhotoKey; items: { href: string; name: string }[]; unit: string };

function Group({ title, entries }: { title: string; entries: Entry[] }) {
  return (
    <>
      <h3>{title}</h3>
      <ul className="index-grid">
        {entries.map((e) => {
          const first = e.items.length > 8 ? 7 : 8; // never "1 more"
          return (
          <li key={e.key} className="index-item">
            <Photo name={e.photo} decorative sizes="(min-width: 900px) 25vw, 100vw" />
            <div className="index-words">
              <h4><Link href={e.href}>{e.name}</Link></h4>
              {e.text && <p>{e.text}</p>}
              <ul>{e.items.slice(0, first).map((i) => <li key={i.href}><Link href={i.href}>{i.name}</Link></li>)}</ul>
              {e.items.length > first && (
                <details>
                  <summary>{e.items.length - first} more {e.unit}<span className="sr-only"> in {e.name}</span></summary>
                  <ul>{e.items.slice(first).map((i) => <li key={i.href}><Link href={i.href}>{i.name}</Link></li>)}</ul>
                </details>
              )}
            </div>
          </li>
          );
        })}
      </ul>
    </>
  );
}

/** Everything the business does on one page, each with its own link: first the services, then the products, cleaning last. */
export function ServiceIndex({ t, categories, services, cleaning }: HomeData) {
  const work = (list: HomeData["services"]): Entry[] => list.map((s) => ({ key: s.slug, href: `/services/${s.slug}`, name: s.name, text: s.summary, photo: SERVICE_PHOTO[s.slug] ?? "samples", unit: "services", items: s.services.map((x) => ({ href: `/services/${s.slug}#${x.slug}`, name: x.name })) }));
  const main = services.filter((s) => s.division !== "cleaning");
  return (
    <section id="all-services" aria-labelledby="index-title" className="index">
      <div className="container-site">
        <h2 id="index-title">{t("home.servicesTitle")}</h2>
        <p className="index-text">{t("home.servicesText")}</p>
        {main.length > 0 && <Group title="Services to book" entries={work(main)} />}
        {categories.length > 0 && <Group title="Products to shop" entries={categories.map((c) => ({ key: c.slug, href: `/shop/${c.slug}`, name: c.name, text: c.description, photo: categoryPhoto(c.slug), unit: "ranges", items: c.children.map((x) => ({ href: `/shop/${x.slug}`, name: x.name })) }))} />}
        {cleaning.length > 0 && <Group title="Cleaning services" entries={work(cleaning)} />}
      </div>
    </section>
  );
}