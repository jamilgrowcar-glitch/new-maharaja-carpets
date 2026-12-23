import type { Question } from "./booking-questions";

/**
 * Quotation project types, the questions asked for each, and status names.
 * Safe to use in the browser and on the server.
 */

const supply: Question = { key: "supply", label: "Material", type: "select", required: true, options: ["Supply and install (material from you)", "Install only (I have the material)", "Supply only (no installation)", "Not sure yet"] };
const floorLift: Question = { key: "access", label: "Floor and lift", type: "select", options: ["Ground floor", "Upper floor, lift available", "Upper floor, no lift"] };

export type ProjectType = {
  label: string;
  short: string;
  /** flooring | interiors | furniture | cleaning: used for reports and for jobs created from the quotation */
  division: string;
  questions: Question[];
  /** Whether measurements are useful, and how to describe them */
  measure: { use: boolean; hint: string; dims: [string, string, string?] };
};

export const PROJECT_TYPES: Record<string, ProjectType> = {
  flooring: {
    label: "Flooring and carpets",
    short: "Carpet, carpet tiles, artificial grass, vinyl, SPC, wooden and laminate flooring",
    division: "flooring",
    questions: [
      { key: "flooring", label: "Type of flooring", type: "select", required: true, options: ["Wall-to-wall carpet", "Carpet tiles", "Artificial grass", "Vinyl / PVC / SPC", "Wooden / laminate", "Not sure, please suggest"] },
      { key: "currentFloor", label: "Current floor", type: "select", options: ["Tiles", "Marble / granite", "Cement / screed", "Wooden", "Old carpet", "Soil / outdoor", "Not sure"] },
      supply,
      floorLift,
    ],
    measure: { use: true, hint: "Length and width of each room or area. We measure exactly at the site visit.", dims: ["Length", "Width"] },
  },
  curtains_blinds: {
    label: "Curtains and blinds",
    short: "Curtains, roller, zebra, roman, vertical and wooden blinds, motorised options",
    division: "flooring",
    questions: [
      { key: "product", label: "What do you need?", type: "select", required: true, options: ["Curtains", "Roller blinds", "Zebra blinds", "Roman blinds", "Vertical blinds", "Wooden / venetian blinds", "Motorised curtains or blinds", "Not sure, please suggest"] },
      { key: "windows", label: "Number of windows or doors", type: "number", min: 1, max: 5000, required: true },
      { key: "light", label: "Light control", type: "select", options: ["Sheer (lets light in)", "Dim-out", "Blackout", "Not sure"] },
      { key: "mount", label: "Fitting", type: "select", options: ["Ceiling", "Wall above the window", "Inside the window frame", "Not sure"] },
      supply,
    ],
    measure: { use: true, hint: "Width and height of each window or door opening.", dims: ["Width", "Height"] },
  },
  wallpaper: {
    label: "Wallpaper and wall panels",
    short: "Wallpaper, wall panels and acoustic panels",
    division: "interiors",
    questions: [
      { key: "product", label: "What do you need?", type: "select", required: true, options: ["Wallpaper", "Wall panels", "Acoustic panels", "Wallpaper removal", "Not sure, please suggest"] },
      { key: "walls", label: "Number of walls", type: "number", min: 1, max: 1000, required: true },
      { key: "wallState", label: "Wall condition", type: "select", options: ["Painted, smooth", "Old wallpaper on it", "Damp or cracks", "Not sure"] },
      supply,
    ],
    measure: { use: true, hint: "Width and height of each wall.", dims: ["Width", "Height"] },
  },
  installation: {
    label: "Installation project",
    short: "Office workstations, furniture installation, glass film, decking, balcony and refurbishment work",
    division: "interiors",
    questions: [
      { key: "scope", label: "What do you need installed or done?", type: "text", long: true, maxLength: 1500, required: true },
      { key: "property", label: "Property type", type: "select", options: ["Home", "Office", "Shop / showroom", "Hotel / restaurant", "Other"] },
      supply,
      floorLift,
    ],
    measure: { use: true, hint: "Sizes of the areas involved, if you have them.", dims: ["Length / width", "Width / height", "Height"] },
  },
  custom_furniture: {
    label: "Custom furniture",
    short: "Sofas, beds, wardrobes, tables or office furniture made to your size and design",
    division: "furniture",
    questions: [
      { key: "item", label: "What should we make?", type: "select", required: true, options: ["Sofa", "Bed", "Wardrobe", "Dining table and chairs", "TV unit / storage", "Modular kitchen", "Office furniture", "Other"] },
      { key: "count", label: "How many pieces?", type: "number", min: 1, max: 10_000, required: true },
      { key: "material", label: "Material preference", type: "select", options: ["Solid wood", "Plywood / engineered wood", "Metal", "Fabric upholstery", "Leather / leatherette", "Not sure, please suggest"] },
      { key: "finish", label: "Colour or finish", type: "text", maxLength: 120 },
      { key: "design", label: "Describe the design", type: "text", long: true, maxLength: 1000, required: true, hint: "Size, style, number of seats or doors, anything you have in mind. Photos or drawings help a lot." },
    ],
    measure: { use: true, hint: "Space available, or the size you want each piece.", dims: ["Length", "Width / depth", "Height"] },
  },
  bulk_order: {
    label: "Bulk or project order",
    short: "Large quantities of furniture, carpets, flooring or furnishings for offices, hotels and projects",
    division: "furniture",
    questions: [
      { key: "items", label: "Products and quantities", type: "text", long: true, maxLength: 1500, required: true, hint: "One per line, e.g. “Office chairs, 40” or “Carpet tiles, about 2,000 sq ft”. Product names from our shop are fine." },
      { key: "buyer", label: "Type of buyer", type: "select", options: ["Company / office", "Hotel / restaurant", "Builder / contractor", "Architect / interior designer", "School / hospital / institution", "Reseller / dealer", "Other"] },
      { key: "install", label: "Do you need installation?", type: "select", options: ["Yes", "No, delivery only", "Some items"] },
    ],
    measure: { use: false, hint: "", dims: ["Length", "Width"] },
  },
  commercial_cleaning: {
    label: "Commercial cleaning",
    short: "Offices, hotels, shops, hospitals, schools and other premises, one-time or on contract",
    division: "cleaning",
    questions: [
      { key: "premises", label: "Type of premises", type: "select", required: true, options: ["Office", "Hotel", "Restaurant", "Showroom / shop", "Hospital / clinic", "School / college", "Factory / warehouse", "Other"] },
      { key: "area", label: "Approximate area", type: "number", min: 1, max: 10_000_000, unit: "sq ft", required: true },
      { key: "frequency", label: "How often?", type: "select", required: true, options: ["One time", "Daily", "Weekly", "Monthly", "Annual maintenance contract"] },
      { key: "scope", label: "What needs cleaning?", type: "text", long: true, maxLength: 800, hint: "Floors, washrooms, glass, carpets, chairs, kitchens, after construction…" },
      { key: "timing", label: "Preferred working time", type: "select", options: ["During business hours", "After business hours", "Weekends", "Flexible"] },
    ],
    measure: { use: false, hint: "", dims: ["Length", "Width"] },
  },
  other: {
    label: "Something else",
    short: "Tell us what you need",
    division: "interiors",
    questions: [{ key: "scope", label: "What do you need?", type: "text", long: true, maxLength: 1500, required: true }],
    measure: { use: true, hint: "Any sizes that help us understand the job.", dims: ["Length", "Width", "Height"] },
  },
};

export const TIMELINES = ["As soon as possible", "Within 2 weeks", "Within a month", "In 1 to 3 months", "Just comparing prices"];
export const BUDGETS = ["Under ₹25,000", "₹25,000 – ₹1 lakh", "₹1 – 5 lakh", "₹5 – 20 lakh", "Above ₹20 lakh", "Not decided"];

export const QUOTE_STATUS_LABEL: Record<string, string> = {
  new: "Received",
  reviewing: "Being prepared",
  quoted: "Quotation sent",
  changes_requested: "Changes requested",
  approved: "Approved",
  declined: "Declined",
  converted: "Order / job created",
  closed: "Closed",
};

export const QUOTATION_STATUS_LABEL: Record<string, string> = {
  draft: "Draft (not sent)",
  sent: "Sent",
  approved: "Approved",
  changes_requested: "Changes requested",
  declined: "Declined",
  superseded: "Replaced by a newer version",
};

/** Requests still being worked on. */
export const OPEN_QUOTE_STATUSES = ["new", "reviewing", "quoted", "changes_requested", "approved"];

export const ITEM_UNITS = ["piece", "set", "sq ft", "sq m", "running ft", "metre", "panel", "roll", "window", "seat", "visit", "job", "month", "lot"];

/** Best first guess of the project type from where the customer came from (product, service or category slug). */
export function guessProjectType(source: string) {
  // This group holds floors, blinds and carpets together, so only the service itself says which it is.
  const s = source.toLowerCase().replace(/^flooring-blinds-carpets\s+/, "");
  if (!s) return "";
  if (/cleaning-(equipment|materials)/.test(s)) return "bulk_order";
  if (/clean/.test(s)) return "commercial_cleaning";
  if (/curtain|blind/.test(s)) return "curtains_blinds";
  if (/wallpaper|wall-panel|acoustic/.test(s)) return "wallpaper";
  if (/carpet|grass|flooring|vinyl|spc|laminate|decking/.test(s)) return "flooring";
  if (/install|workstation|glass-film|refurbish|balcony/.test(s)) return "installation";
  if (/furniture|sofa|chair|table|bed|mattress|wardrobe|cabinet|desk|storage|repair/.test(s)) return "custom_furniture";
  return "";
}

export const quoteRef =(number: string, version: number) => `${number}-${version}`;
