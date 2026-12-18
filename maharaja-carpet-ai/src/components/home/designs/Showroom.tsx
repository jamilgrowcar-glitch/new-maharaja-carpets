import Link from "next/link";
import type { HomeData } from "@/components/home/home-data";
import { Campaigns, Collections, Faq, Featured, How, Paths, Quote, Services, Why } from "@/components/home/HomeSections";
import { categoryPhoto, CleaningPhoto, Headline, Photo, solutions } from "./shared";

/** Places in the room photo that lead to a category. x and y in percent, for a wide screen and for a phone. */
const spots = [
  { label: "Wall decor", slug: "wallpaper-wall-decor", at: ["50%", "22%", "50%", "22%"] },
  { label: "Sofas", slug: "home-furniture-fabric-sofas", at: ["44%", "72%", "8%", "72%"] },
  { label: "Tables", slug: "home-furniture-coffee-tables", at: ["62%", "80%", "40%", "88%"] },
  { label: "Cushions", slug: "more-for-interiors-sofa-cushions", at: ["58%", "58%", "56%", "62%"] },
];

/** "Bright showroom": white and orange, photo-led, quick to shop. */
export function ShowroomHome(d: HomeData) {
  const { t, categories } = d;
  // A category that was switched off in the admin has no page, so its label disappears too.
  const open = new Set(categories.flatMap((c) => [c.slug, ...c.children.map((s) => s.slug)]));
  return (
    <>
      <section aria-labelledby="categories-title" className="show-cats container-site">
        <h2 id="categories-title" className="sr-only">Shop by category</h2>
        <ul>
          {categories.map((c) => (
            <li key={c.slug}>
              <Link href={`/shop/${c.slug}`}>
                <Photo name={categoryPhoto(c.slug)} decorative sizes="112px" />
                {c.name}
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section className="show-hero container-site">
        <div className="show-room">
          <Photo name="orangeRoom" preload sizes="(min-width: 1312px) 1250px, 100vw" />
          {spots.filter((s) => open.has(s.slug)).map((s) => (
            <Link key={s.slug} href={`/shop/${s.slug}`} className="show-spot" style={{ "--x": s.at[0], "--y": s.at[1], "--mx": s.at[2], "--my": s.at[3] } as React.CSSProperties}>
              <i aria-hidden="true" />
              <span>{s.label}</span>
            </Link>
          ))}
        </div>
        <div className="show-say">
          <Headline t={t} />
          <p>{t("home.heroText")}</p>
          <div className="flex flex-wrap gap-3">
            <Link href="/shop" className="btn btn-primary">Shop Our Products</Link>
            <Link href="/services" className="btn btn-outline">Explore Our Services</Link>
            <Link href="/request-a-quote" className="btn btn-outline">Get a Free Quote</Link>
          </div>
        </div>
      </section>
      <Campaigns {...d} />
      <Featured {...d} />
      <section aria-labelledby="solutions-title" className="show-work">
        <div className="container-site">
          <h2 id="solutions-title">{t("home.solutionsTitle")}</h2>
          <ul>
            {solutions(d).map((s) => (
              <li key={s.href}>
                <Link href={s.href} className="group">
                  <Photo name={s.photo} decorative sizes="(min-width: 900px) 160px, 112px" />
                  <div>
                    <h3>{s.title}</h3>
                    <p className="show-text">{s.text}</p>
                    <span className="show-more group-hover:underline underline-offset-4">{s.action}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <Collections {...d} />
      <Services {...d} />
      <Paths {...d} />
      <Why {...d} />
      <How {...d} />
      <CleaningPhoto {...d} />
      <Faq {...d} />
      <Quote {...d} />
    </>
  );
}
