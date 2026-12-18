import type { HomeData } from "@/components/home/home-data";
import { Campaigns, Categories, ClassicHero, Cleaning, Collections, Faq, Featured, How, Paths, Quote, Services, Solutions, Why } from "@/components/home/HomeSections";

/** "Classic green": the first design of the website. */
export function ClassicHome(d: HomeData) {
  return (
    <>
      <ClassicHero {...d} />
      <Campaigns {...d} />
      <Paths {...d} />
      <Solutions {...d} />
      <Featured {...d} />
      <Categories {...d} />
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
