import type { Metadata } from "next";
import { pageMeta } from "@/lib/content";
import { JsonLd } from "@/components/ui/JsonLd";
import { businessData } from "@/lib/seo";
import { ranges } from "@/lib/ranges";
import { getDesign } from "@/lib/design";
import type { DesignId } from "@/lib/designs";
import { getHomeData, type HomeData } from "@/components/home/home-data";
import { ClassicHome } from "@/components/home/designs/Classic";
import { RoyalHome } from "@/components/home/designs/Royal";
import { ShowroomHome } from "@/components/home/designs/Showroom";
import { GalleryHome } from "@/components/home/designs/Gallery";
import { TilesHome } from "@/components/home/designs/Tiles";
import { CinemaHome } from "@/components/home/designs/Cinema";
import { BuildHome, DoorsHome, HouseHome, RingHome } from "@/components/home/designs/Films";

export const generateMetadata = (): Promise<Metadata> => pageMeta("home");

/** One arrangement of the homepage per website design (Admin > Website design). */
const homes: Record<DesignId, (d: HomeData) => React.ReactNode> = {
  classic: ClassicHome,
  royal: RoyalHome,
  showroom: ShowroomHome,
  gallery: GalleryHome,
  tiles: TilesHome,
  cinema: CinemaHome,
  build: BuildHome,
  house: HouseHome,
  doors: DoorsHome,
  ring: RingHome,
};

export default async function HomePage() {
  const [design, data] = await Promise.all([getDesign(), getHomeData()]);
  const Home = homes[design];
  const { faqs } = data;
  const faqJsonLd = faqs.length
    ? {
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })),
      }
    : null;

  return (
    <>
      <JsonLd data={businessData(data.settings, data.services, ranges(data.t))} />
      {faqJsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd).replace(/</g, "\\u003c") }} />}
      <Home {...data} />
    </>
  );
}
