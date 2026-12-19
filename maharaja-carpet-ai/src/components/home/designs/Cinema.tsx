import Link from "next/link";
import type { HomeData } from "@/components/home/home-data";
import { Campaigns, Faq, Featured, Quote } from "@/components/home/HomeSections";
import { carpetChapters } from "./film/chapters";
import { Film } from "./film/Film";
import { HoldCarpet } from "./film/HoldCarpet";
import { ServiceIndex } from "./ServiceIndex";
import { Photo, solutions } from "./shared";

/** "Cinematic carpet": a carpet unrolls through a dark room until the sun comes in. Pictures of the blue room and its carpet are computer-made. */
export function CinemaHome(d: HomeData) {
  const { t, pair } = d;
  return (
    <>
      <Film scene="cinema" list={carpetChapters(d)} label="A carpet unrolls into a room" cue="Scroll to unroll the carpet" />
      <Campaigns {...d} />
      <HoldCarpet />
      <section aria-labelledby="solutions-title" className="cine-work">
        <h2 id="solutions-title">{t("home.solutionsTitle")}</h2>
        <ul>
          {solutions(d).map((s) => (
            <li key={s.href}>
              <Link href={s.href}>
                <span className="cine-text"><span className="cine-name">{s.title}</span><span>{s.text}</span><b>{s.action}</b></span>
                <Photo name={s.photo} decorative sizes="(min-width: 820px) 62vw, 100vw" className="cine-sheet" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <Featured {...d} />
      <ServiceIndex {...d} />
      <section aria-labelledby="how-title" className="cine-how">
        <h2 id="how-title">{t("home.howTitle")}</h2>
        <p>{t("home.howText")}</p>
        <ol>{[1, 2, 3, 4].map((n) => pair(`home.how${n}`)).map((s, i) => <li key={i}><h3>{s.title}</h3><p>{s.text}</p></li>)}</ol>
      </section>
      <Faq {...d} />
      <div className="cine-trim" aria-hidden="true" />
      <Quote {...d} />
    </>
  );
}