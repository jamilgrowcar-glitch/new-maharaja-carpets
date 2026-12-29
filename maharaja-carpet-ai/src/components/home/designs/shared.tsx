import Link from "next/link";
import { ProductPhoto } from "@/components/ui/ProductPhoto";
import type { HomeData } from "@/components/home/home-data";

/**
 * Drawings of rooms and materials used by the designs (made by scripts/make-drawings.mjs). They are drawings on purpose:
 * stock photos here would look like the shop's own goods and work.
 */
const drawing = (file: string, alt: string) => ({ src: `/drawings/${file}.svg`, alt });
export const PHOTOS = {
  pattern: drawing("carpet", "Drawing of a red carpet with flowers"),
  carpetRoom: drawing("carpet-room", "Drawing of a living room with a patterned carpet"),
  rug: drawing("carpet-roll", "Drawing of a rolled carpet"),
  bedroom: drawing("bedroom", "Drawing of a bedroom"),
  office: drawing("office", "Drawing of an office with carpet tiles"),
  wall: drawing("wall-room", "Drawing of a living room with pictures on the wall"),
  orangeRoom: drawing("living-room", "Drawing of a living room with an orange sofa, pictures and a plant"),
  sofa: drawing("sofa", "Drawing of a blue sofa in front of a window"),
  leather: drawing("leather", "Drawing of a brown leather sofa"),
  clean: drawing("clean", "Drawing of a clean room with a bucket and a broom"),
  wood: drawing("wood", "Drawing of wooden boards"),
  woodRoom: drawing("wood-room", "Drawing of a room with a wooden floor"),
  samples: drawing("samples", "Drawing of flooring samples in different wood colours"),
  blind: drawing("blind", "Drawing of blind slats"),
  blindRoom: drawing("blind-room", "Drawing of a room with a blind at the window"),
  windowBlind: drawing("blind-room", "Drawing of a window with a blind"),
  curtain: drawing("curtain", "Drawing of curtain fabric"),
  curtainRoom: drawing("curtain-room", "Drawing of a room with curtains"),
  panel: drawing("panel", "Drawing of a wooden wall panel"),
  panelRoom: drawing("panel-room", "Drawing of a sofa in front of a wooden wall panel"),
  grass: drawing("grass", "Drawing of artificial grass"),
  dining: drawing("dining", "Drawing of a dining table with chairs"),
  chair: drawing("chair", "Drawing of an office chair"),
  cushion: drawing("bedroom", "Drawing of a bed with pillows"),
} as const;
export type PhotoKey = keyof typeof PHOTOS;

/** Fills its box (class "photo"). Beside a text that says the same, the picture is decoration: no alt text. */
export function Photo({ name, sizes, preload, decorative = false, className = "" }: { name: PhotoKey; sizes: string; preload?: boolean; decorative?: boolean; className?: string }) {
  return (
    <span className={`photo ${className}`}>
      <ProductPhoto src={PHOTOS[name].src} alt={decorative ? "" : PHOTOS[name].alt} sizes={sizes} preload={preload} />
    </span>
  );
}

const CATEGORY_PHOTO: Record<string, PhotoKey> = {
  flooring: "wood", "curtains-blinds": "windowBlind", "carpets-rugs": "carpetRoom", "artificial-grass": "grass",
  "wallpaper-wall-decor": "panel", "more-for-interiors": "cushion", "office-furniture": "chair", "home-furniture": "dining",
};
/** A category added later has no photo of its own here and gets the flooring samples. */
export const categoryPhoto = (slug: string): PhotoKey => CATEGORY_PHOTO[slug] ?? "samples";

/** The four divisions, in the order of the business, with their addresses and photos. */
export const solutions = ({ pair }: Pick<HomeData, "pair">) =>
  ([
    { href: "/collections/flooring-carpets", photo: "carpetRoom", action: "Shop flooring and carpets" },
    { href: "/services/installation-services", photo: "wall", action: "See interior services" },
    { href: "/shop/home-furniture", photo: "sofa", action: "Shop furniture" },
    { href: "/services#div-cleaning", photo: "clean", action: "See cleaning services" },
  ] as const).map((s, i) => ({ ...s, ...pair(`home.solution${i + 1}`) }));

/** The headline keeps the line breaks typed in Admin > Website content. */
export const Headline = ({ t }: Pick<HomeData, "t">) => <h1>{t("home.heroTitle").split("\n").map((l, i) => <span key={i} className="block">{l}</span>)}</h1>;

/** Shop by category, with a photo for each. */
export function CategoryPhotos({ t, categories }: HomeData) {
  return (
    <section aria-labelledby="categories-title" className="home-categories py-20 md:py-24">
      <div className="container-site">
        <h2 id="categories-title" className="text-4xl md:text-5xl">Shop by category</h2>
        <p className="measure mt-3 text-stone">{t("home.categoriesText")}</p>
        <ul className="mt-10 grid grid-cols-2 gap-x-4 gap-y-9 md:grid-cols-4 md:gap-x-6">
          {categories.map((c) => (
            <li key={c.slug}>
              <Link href={`/shop/${c.slug}`} className="group block">
                <Photo name={categoryPhoto(c.slug)} decorative sizes="(min-width: 768px) 25vw, 50vw" className="category-photo" />
                <h3 className="mt-4 text-xl group-hover:underline underline-offset-4 md:text-2xl">{c.name}</h3>
                <p className="mt-1 text-sm text-stone">{c.children.length} ranges</p>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Deep cleaning with a large photo and a link to every cleaning service. */
export function CleaningPhoto({ t, cleaning }: HomeData) {
  return (
    <section aria-labelledby="cleaning-title" className="cleaning-split">
      <Photo name="clean" sizes="(min-width: 900px) 60vw, 100vw" />
      <div className="cleaning-text">
        <h2 id="cleaning-title">{t("home.cleaningTitle")}</h2>
        <p>{t("home.cleaningText")}</p>
        <ul>
          {cleaning.map((sc) => <li key={sc.slug}><Link href={`/services/${sc.slug}`}>{sc.name}</Link></li>)}
        </ul>
        <div className="flex flex-wrap gap-3">
          <Link href="/book-a-service" className="btn btn-primary">Book a cleaning</Link>
          <Link href="/services/office-commercial-cleaning" className="btn btn-outline">Office cleaning quote</Link>
        </div>
      </div>
    </section>
  );
}
