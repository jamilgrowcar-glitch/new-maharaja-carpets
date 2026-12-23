/**
 * Questions asked when booking each kind of service, so the team arrives prepared
 * and can confirm the price. Answers are stored with the booking as label/value pairs.
 */

export type Question =
  | { key: string; label: string; type: "select"; options: string[]; required?: boolean; hint?: string }
  | { key: string; label: string; type: "number"; min?: number; max?: number; unit?: string; required?: boolean; hint?: string }
  | { key: string; label: string; type: "text"; maxLength?: number; required?: boolean; hint?: string; long?: boolean };

const property: Question = { key: "property", label: "Property type", type: "select", required: true, options: ["Apartment / flat", "Independent house", "Villa", "Office", "Shop / showroom", "Other"] };
const furnished: Question = { key: "furnished", label: "Is the place furnished?", type: "select", options: ["Furnished", "Semi-furnished", "Empty"] };
const area: Question = { key: "area", label: "Approximate area", type: "number", min: 1, max: 1_000_000, unit: "sq ft", hint: "A rough figure is fine." };
const floor: Question = { key: "floor", label: "Floor and lift", type: "select", options: ["Ground floor", "Upper floor, lift available", "Upper floor, no lift"] };
const supply: Question = { key: "supply", label: "Material", type: "select", required: true, options: ["Supply and install (we bring the material)", "Install only (I have the material)", "Not sure yet"] };

/** Questions by service category slug, with a few service-specific sets for installations. */
const BY_CATEGORY: Record<string, Question[]> = {
  "home-deep-cleaning": [
    property,
    { key: "bhk", label: "Size", type: "select", required: true, options: ["1 RK / studio", "1 BHK", "2 BHK", "3 BHK", "4 BHK", "5 BHK or larger"] },
    area,
    furnished,
    { key: "bathrooms", label: "Number of bathrooms", type: "number", min: 0, max: 20 },
  ],
  "office-commercial-cleaning": [
    { key: "premises", label: "Type of premises", type: "select", required: true, options: ["Office", "Hotel", "Restaurant", "Showroom / shop", "Hospital / clinic", "School / college", "Other"] },
    { ...area, required: true },
    { key: "frequency", label: "How often?", type: "select", required: true, options: ["One time", "Weekly", "Monthly", "Ongoing contract"] },
    { key: "timing", label: "Preferred working time", type: "select", options: ["During business hours", "After business hours", "Weekend"] },
  ],
  "sofa-cleaning": [
    { key: "seats", label: "Number of seats in total", type: "number", min: 1, max: 100, required: true, hint: "For example, a 3-seater and two single chairs = 5 seats." },
    { key: "material", label: "Material", type: "select", required: true, options: ["Fabric", "Leather / leatherette", "Velvet / suede", "Not sure"] },
    { key: "stains", label: "Any stains or smells?", type: "select", options: ["No", "A few stains", "Heavy stains", "Pet or other odour"] },
  ],
  "carpet-cleaning": [
    { key: "pieces", label: "Number of carpets or rugs", type: "number", min: 0, max: 200 },
    { ...area, label: "Approximate carpet area", hint: "For wall-to-wall carpet or carpet tiles." },
    { key: "material", label: "Material", type: "select", options: ["Wool", "Synthetic", "Silk / delicate", "Not sure"] },
  ],
  "mattress-upholstery-cleaning": [
    { key: "items", label: "What needs cleaning?", type: "text", maxLength: 200, required: true, hint: "For example: 2 queen mattresses, 6 dining chairs." },
    { key: "mattressSize", label: "Mattress size (if any)", type: "select", options: ["No mattress", "Single", "Double", "Queen", "King", "Mixed sizes"] },
  ],
  "furniture-repair": [
    { key: "itemType", label: "Item", type: "select", required: true, options: ["Sofa", "Recliner", "Chair", "Office chair", "Table", "Bed", "Wardrobe / cabinet", "Other"] },
    { key: "count", label: "Number of items", type: "number", min: 1, max: 500, required: true },
    { key: "problem", label: "What needs fixing?", type: "text", long: true, maxLength: 600, required: true, hint: "Describe the damage. Photos help us bring the right parts." },
  ],
};

const FLOORING: Question[] = [
  { ...area, label: "Approximate floor area", required: true },
  { key: "currentFloor", label: "Current floor", type: "select", options: ["Tiles", "Marble / granite", "Cement", "Wooden", "Carpet", "Soil / outdoor", "Not sure"] },
  supply,
  floor,
];
const WALLS: Question[] = [
  { key: "walls", label: "Number of walls", type: "number", min: 1, max: 200, required: true },
  { ...area, label: "Approximate wall area", hint: "Width × height of each wall, added up. A rough figure is fine." },
  { key: "wallState", label: "Wall condition", type: "select", options: ["Painted, smooth", "Old wallpaper on it", "Damp or cracks", "Not sure"] },
  supply,
];
const WINDOWS: Question[] = [
  { key: "windows", label: "Number of windows or doors", type: "number", min: 1, max: 500, required: true },
  { key: "mount", label: "Fitting", type: "select", options: ["Ceiling", "Wall above the window", "Inside the window frame", "Not sure"] },
  supply,
];
const OTHER_INSTALL: Question[] = [
  { key: "scope", label: "What do you need installed?", type: "text", long: true, maxLength: 600, required: true },
  { ...area, label: "Approximate size or area" },
  supply,
];

function installationQuestions(serviceSlug: string): Question[] {
  if (/carpet|grass|flooring|decking/.test(serviceSlug)) return FLOORING;
  if (/wallpaper|wall-panel|acoustic/.test(serviceSlug)) return WALLS;
  if (/curtain|blind/.test(serviceSlug)) return WINDOWS;
  return OTHER_INSTALL;
}

export function questionsFor(categorySlug: string, serviceSlug: string): Question[] {
  if (categorySlug === "flooring-blinds-carpets" || categorySlug === "installation-services") return installationQuestions(serviceSlug);
  return BY_CATEGORY[categorySlug] ?? [{ key: "scope", label: "What do you need?", type: "text", long: true, maxLength: 600, required: true }];
}

export type Answer = { label: string; value: string };

/** Checks answers from a form against the questions. Returns errors keyed `q_<key>`. */
export function readAnswers(questions: Question[], get: (name: string) => string) {
  const answers: Answer[] = [];
  const errors: Record<string, string> = {};
  for (const q of questions) {
    const raw = get(`q_${q.key}`).trim();
    if (!raw) {
      if (q.required) errors[`q_${q.key}`] = "Please answer this";
      continue;
    }
    if (q.type === "select") {
      if (!q.options.includes(raw)) errors[`q_${q.key}`] = "Choose one of the options";
      else answers.push({ label: q.label, value: raw });
    } else if (q.type === "number") {
      const n = Number(raw.replace(/,/g, ""));
      if (!Number.isFinite(n) || n < (q.min ?? 0) || n > (q.max ?? 1_000_000)) errors[`q_${q.key}`] = `Enter a number${q.max ? ` up to ${q.max.toLocaleString("en-IN")}` : ""}`;
      else answers.push({ label: q.label, value: `${n.toLocaleString("en-IN")}${q.unit ? ` ${q.unit}` : ""}` });
    } else {
      answers.push({ label: q.label, value: raw.slice(0, q.maxLength ?? 300) });
    }
  }
  return { answers, errors };
}

export function parseAnswers(json: string): Answer[] {
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v.filter((a) => a && typeof a.label === "string" && typeof a.value === "string") : [];
  } catch {
    return [];
  }
}
