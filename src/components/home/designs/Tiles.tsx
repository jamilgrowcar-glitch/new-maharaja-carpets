import Link from "next/link";
import type { HomeData } from "@/components/home/home-data";
import { Campaigns, Cleaning, Collections, Faq, Featured, How, Paths, Quote, Services, Why } from "@/components/home/HomeSections";
import { CategoryPhotos, Headline, Photo, solutions } from "./shared";

function Tile({ s, n }: { s: ReturnType<typeof solutions>[number]; n: number }) {
  return (
    <Link href={s.href} className={`tile tile-c${n}`}>
      <h2>{s.title}</h2>
      <p>{s.text}</p>
    </Link>
  );
}

/** "Colour tiles": laid like carpet tiles, with a colour for every kind of work. */
export function TilesHome(d: HomeData) {
  const { t } = d;
  const [one, two, three, four] = solutions(d);
  return (
    <>
      <section className="mosaic">
        <div className="tile tile-say">
          <Headline t={t} />
          <p>{t("home.heroText")}</p>
          <div className="flex flex-wrap gap-3">
            <Link href="/services" className="btn btn-gold">Explore Our Services</Link>
            <Link href="/shop" className="btn btn-outline-light">Shop Our Products</Link>
            <Link href="/request-a-quote" className="btn btn-outline-light">Get a Free Quote</Link>
          </div>
        </div>
        <Photo name="carpetRoom" preload sizes="(min-width: 1000px) 40vw, 100vw" className="tile tile-p1" />
        <Tile s={one} n={1} />
        <Tile s={two} n={2} />
        <Photo name="orangeRoom" sizes="(min-width: 1000px) 40vw, 50vw" className="tile tile-p2" />
        <Tile s={three} n={3} />
        <Photo name="leather" sizes="(min-width: 1000px) 20vw, 50vw" className="tile tile-p3" />
        <Photo name="clean" sizes="(min-width: 1000px) 40vw, 50vw" className="tile tile-p4" />
        <Tile s={four} n={4} />
      </section>
      <Campaigns {...d} />
      <Featured {...d} />
      <Paths {...d} />
      <CategoryPhotos {...d} />
      <Collections {...d} />
      <Services {...d} />
      <Why {...d} />
      <How {...d} />
      <Cleaning {...d} />
      <Faq {...d} />
      <Quote {...d} />
    </>
  );
}
