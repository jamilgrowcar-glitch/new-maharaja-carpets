/**
 * The looks of the public website. The owner picks one in Admin > Website design.
 * A design changes colours, lettering and the arrangement of the homepage, never texts, products, prices or addresses.
 * Colours and lettering are in src/app/designs.css, the homepages in src/components/home/designs.
 */
export const DESIGNS = [
  { id: "classic", name: "Classic green", look: "Green, ivory and gold with line drawings.", best: "The design you started with.", themeColor: "#1f392a" },
  { id: "royal", name: "Royal carpet", look: "Deep red, navy and gold, with a woven carpet border and arched photos.", best: "A rich, traditional look.", themeColor: "#7c1729" },
  { id: "showroom", name: "Bright showroom", look: "White and orange, round category photos and a room photo you can click.", best: "Selling products quickly.", themeColor: "#ffffff" },
  { id: "gallery", name: "Quiet gallery", look: "Light grey, thin lettering and very large photos. Material samples change the room.", best: "A calm, high-end interiors feel.", themeColor: "#ecedeb" },
  { id: "tiles", name: "Colour tiles", look: "Bold blue, yellow, pink and green blocks, laid like carpet tiles.", best: "Showing every service at once.", themeColor: "#2b2f86" },
  { id: "cinema", name: "Cinematic carpet", look: "Night blue and saffron. A 3D carpet unrolls while you scroll, until the sun comes in.", best: "A luxury film about carpets.", themeColor: "#101e2c", film: true },
  { id: "build", name: "Room that builds itself", look: "Pale blue, peacock green and coral. Floor, blinds, carpet and furniture fly in and make a room.", best: "Showing how you do the whole job.", themeColor: "#e6eff0", film: true },
  { id: "house", name: "House at dusk", look: "Plum, rose and lamplight. An open 3D house with a lit room for every service.", best: "Showing every service in one picture.", themeColor: "#2a1830", film: true },
  { id: "doors", name: "Open doors", look: "Terracotta and sky blue. Doors open one after the other into colourful 3D rooms.", best: "A friendly walk from room to room.", themeColor: "#eef6fb", film: true },
  { id: "ring", name: "Turntable showroom", look: "Walnut, copper and soft green. Eight small 3D showrooms on a turning floor.", best: "An elegant furniture showroom.", themeColor: "#eef3ee", film: true },
] as const;

export type DesignId = (typeof DESIGNS)[number]["id"];

export const DEFAULT_DESIGN: DesignId = "classic";

/** Where the choice is stored (table SiteContent). */
export const DESIGN_KEY = "site.design";

/** Anything that is not a known design falls back to the classic one, so the website always has a look. */
export const toDesign = (value: unknown): DesignId => DESIGNS.find((d) => d.id === value)?.id ?? DEFAULT_DESIGN;

export const isDesign = (value: unknown): value is DesignId => DESIGNS.some((d) => d.id === value);
