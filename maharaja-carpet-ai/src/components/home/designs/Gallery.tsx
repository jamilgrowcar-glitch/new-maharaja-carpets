import Link from "next/link";
import type { HomeData } from "@/components/home/home-data";
import { Campaigns, Collections, Faq, How, Paths, Quote, Services, Why } from "@/components/home/HomeSections";
import { ProductCard } from "@/components/shop/ProductCard";
import { MaterialStage } from "./MaterialStage";
import { CategoryPhotos, CleaningPhoto, Headline, Photo, PHOTOS, solutions, type PhotoKey } from "./shared";

const materials: { label: string; slug: string; room: PhotoKey; sample: PhotoKey }[] = [
  { label: "Carpets and rugs", slug: "carpets-rugs", room: "carpetRoom", sample: "rug" },
  { label: "Wooden floors", slug: "flooring", room: "woodRoom", sample: "wood" },
  { label: "Blinds", slug: "curtains-blinds", room: "blindRoom", sample: "blind" },
  { label: "Curtains", slug: "curtains-blinds", room: "curtainRoom", sample: "curtain" },
  { label: "Wall panels and wallpaper", slug: "wallpaper-wall-decor", room: "wall", sample: "panel" },
];

/** "Quiet gallery": large photos, thin lettering, much space. */
export function GalleryHome(d: HomeData) {
  const { t, categories, featured } = d;
  const open = new Set(categories.map((c) => c.slug));
  return (
    <>
      <section className="gal-hero">
        <div className="container-site">
          <Headline t={t} />
          <div>
            <p>{t("home.heroText")}</p>
            <div className="flex flex-wrap gap-3">
              <Link href="/services" className="btn btn-primary">Explore Our Services</Link>
              <Link href="/shop" className="btn btn-outline">Shop Our Products</Link>
              <Link href="/request-a-quote" className="btn btn-outline">Get a Free Quote</Link>
            </div>
          </div>
        </div>
        <MaterialStage materials={materials.filter((m) => open.has(m.slug)).map((m) => ({ label: m.label, href: `/shop/${m.slug}`, room: PHOTOS[m.room], sample: PHOTOS[m.sample].src }))} />
      </section>
      <Campaigns {...d} />
      <section aria-labelledby="solutions-title" className="gal-list container-site">
        <h2 id="solutions-title">{t("home.solutionsTitle")}</h2>
        <ul>
          {solutions(d).map((s) => (
            <li key={s.href}>
              <Link href={s.href} className="group">
                <h3 className="group-hover:underline underline-offset-8 decoration-1">{s.title}</h3>
                <p>{s.text}</p>
                <Photo name={s.photo} decorative sizes="190px" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
      {featured.length > 0 && (
        <section aria-labelledby="featured-title" className="gal-feat container-site">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 id="featured-title">Featured products</h2>
            <Link href="/shop" className="inline-flex min-h-11 items-center underline underline-offset-8">View all products</Link>
          </div>
          <ul>
            {featured.slice(0, 5).map((p) => <li key={p.id}><ProductCard product={p} /></li>)}
          </ul>
        </section>
      )}
      <CategoryPhotos {...d} />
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
