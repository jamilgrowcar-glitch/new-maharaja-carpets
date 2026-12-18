import type { HomeData } from "@/components/home/home-data";
import { Campaigns, Collections, Faq, Featured, How, Paths, Quote, Why } from "@/components/home/HomeSections";
import { chapters } from "./film/chapters";
import { Film } from "./film/Film";
import { ServiceIndex } from "./ServiceIndex";

/* Four homepages in 3D. The scenes are in film/scenes.ts, colours and lettering in src/app/designs.css and src/app/films.css. */

/** "Room that builds itself": floor, blinds, carpet, walls and furniture come flying in and make one room. */
export const BuildHome = (d: HomeData) => (
  <>
    <Film scene="build" list={chapters(d)} label="A room that is built while you scroll" cue="Scroll and build the room" hint="Drag to look around" again="Build it again" />
    <Campaigns {...d} />
    <ServiceIndex {...d} />
    <Featured {...d} />
    <How {...d} />
    <Why {...d} />
    <Collections {...d} />
    <Faq {...d} />
    <Quote {...d} />
  </>
);

/** "House at dusk": an open house with a lit room for every service. */
export const HouseHome = (d: HomeData) => (
  <>
    <Film scene="house" list={chapters(d)} label="A house with a room for every service" cue="Scroll and walk through the house" hint="Click a room to go there" />
    <Campaigns {...d} />
    <Featured {...d} />
    <ServiceIndex {...d} />
    <Why {...d} />
    <Collections {...d} />
    <How {...d} />
    <Faq {...d} />
    <Quote {...d} />
  </>
);

/** "Open doors": one door opens after the other, each into a room in its own colour. */
export const DoorsHome = (d: HomeData) => (
  <>
    <Film scene="doors" list={chapters(d)} label="Doors that open into rooms" cue="Scroll and open the doors" hint="Click the door to walk on" />
    <Campaigns {...d} />
    <ServiceIndex {...d} />
    <Collections {...d} />
    <Paths {...d} />
    <How {...d} />
    <Why {...d} />
    <Faq {...d} />
    <Quote {...d} />
  </>
);

/** "Turntable showroom": eight small showrooms on a turning floor. */
export const RingHome = (d: HomeData) => (
  <>
    <Film scene="ring" list={chapters(d)} label="A turning showroom" cue="Scroll and turn the showroom" hint="Drag to spin" />
    <Campaigns {...d} />
    <Collections {...d} />
    <ServiceIndex {...d} />
    <Featured {...d} />
    <Why {...d} />
    <How {...d} />
    <Faq {...d} />
    <Quote {...d} />
  </>
);