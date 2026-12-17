import Link from "next/link";
import { ProductPhoto } from "@/components/ui/ProductPhoto";
import type { HomeData } from "@/components/home/home-data";

/** Room and material photos used by the designs. Licence and photographers: public/demo-photos/CREDITS.md */
const photo = (file: string, alt: string) => ({ src: `/demo-photos/${file}.jpg`, alt });
export const PHOTOS = {
  pattern: photo("hand-tufted-wool-area-rug-2", "Close view of a carpet with flowers in red, blue and gold"),
  carpetRoom: photo("hand-tufted-wool-area-rug-3", "Patterned red carpet in a living room"),
  rug: photo("hand-tufted-wool-area-rug-1", "Rolled carpet with a fringe"),
  bedroom: photo("wall-to-wall-residential-carpet-3", "Bedroom with fitted carpet and dark walls"),
  office: photo("commercial-carpet-tiles-loop-pile-1", "Carpet tiles in a meeting room"),
  wall: photo("custom-printed-wall-mural-2", "Living room with wall panels and a large picture"),
  orangeRoom: photo("custom-printed-wall-mural-3", "Living room with an orange sofa, pictures on a green wall and plants"),
  sofa: photo("kaveri-three-seater-sofa-2", "Blue sofa in front of a window"),
  leather: photo("two-seater-leather-recliner-1", "Brown leather sofa in the sun"),
  clean: photo("laminate-flooring-walnut-3", "Bright, clean living room with a wooden floor"),
  wood: photo("laminate-flooring-walnut-1", "Wooden boards"),
  woodRoom: photo("vinyl-sheet-flooring-3", "Room with a wood-look floor"),
  samples: photo("vinyl-sheet-flooring-2", "Flooring samples in different wood colours"),
  blind: photo("zebra-blind-2", "Blind slats"),
  blindRoom: photo("motorised-roller-blind-1", "Room with blinds at the window"),
  windowBlind: photo("made-to-measure-roller-blind-1", "Window with a blind in evening light"),
  curtain: photo("blackout-curtains-pair-1", "Curtain fabric"),
  curtainRoom: photo("blackout-curtains-pair-2", "Room with curtains"),
  panel: photo("fluted-wpc-wall-panel-1", "Wooden wall panel"),
  panelRoom: photo("fluted-wpc-wall-panel-2", "Chair in front of a wooden wall panel"),
  grass: photo("balcony-artificial-grass-25-mm-1", "Roll of artificial grass"),
  dining: photo("six-seater-solid-wood-dining-table-3", "Dining table with six chairs"),
  chair: photo("ergonomic-mesh-office-chair-1", "White office chair"),
  cushion: photo("queen-bed-with-hydraulic-storage-1", "Bed with cushions"),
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
