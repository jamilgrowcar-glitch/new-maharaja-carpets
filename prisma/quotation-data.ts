/**
 * The starting product and service list for Quotation Management, as given by the business.
 * It was put into the database once by the migration 20261216120000_quotation_management; after that
 * everything is changed in admin. No prices, GST rates or product specifications are assumed here.
 *
 * Each item: "Name | unit". Add "| service" for work and "| goods" for things, where it differs from the category.
 */
type Category = { name: string; kind: "goods" | "service"; items: string };

export const QUOTE_CATALOG: Category[] = [
  {
    name: "Carpets", kind: "goods",
    items: `Roller Carpet | sq ft
Wall-to-Wall Carpet | sq ft
Carpet Tiles | sq ft
Carpet Rolls | sq ft
Printed Carpet | sq ft
Designer Carpet | sq ft
Office Carpet | sq ft
Commercial Carpet | sq ft
Residential Carpet | sq ft
Nylon Carpet | sq ft
Polyester Carpet | sq ft
Wool Carpet | sq ft
Outdoor Carpet | sq ft
Carpet Runner | running ft
Carpet Underlay | sq ft
Carpet Padding | sq ft
Carpet Accessories | set
Custom Carpet | sq ft`,
  },
  {
    name: "Artificial Grass", kind: "goods",
    items: `Artificial Grass | sq ft
Artificial Turf | sq ft
Garden Grass | sq ft
Balcony Grass | sq ft
Terrace Grass | sq ft
Sports Turf | sq ft
Landscape Grass | sq ft
Playground Turf | sq ft
Artificial Grass Carpet | sq ft
Installation and Removal | sq ft | service | Installation and removal of artificial grass.`,
  },
  {
    name: "Flooring", kind: "goods",
    items: `PVC Flooring | sq ft
SPC Flooring | sq ft
Vinyl Flooring | sq ft
Laminate Flooring | sq ft
Wooden Flooring | sq ft
Rubber Flooring | sq ft
Floor Mats | piece
Floor Covering | sq ft
Flooring Installation | sq ft | service
Flooring Repair | job | service
Flooring Removal | sq ft | service`,
  },
  {
    name: "Wallpaper", kind: "goods",
    items: `Vinyl Wallpaper | roll
3D Wallpaper | sq ft
Designer Wallpaper | roll
Printed Wallpaper | roll
Textured Wallpaper | roll
Fabric Wallpaper | roll
Commercial Wallpaper | roll
Residential Wallpaper | roll
Wall Panels | sq ft
Decorative Wall Panels | sq ft
Wall Coverings | sq ft
Wallpaper Installation | roll | service
Wallpaper Removal | sq ft | service`,
  },
  {
    name: "Curtains and Blinds", kind: "goods",
    items: `Roller Blind | sq ft
Roller Blind Blackout | sq ft
Sunscreen Roller Blind | sq ft
Vertical Blind | sq ft
Venetian Blind | sq ft
Roman Blind | sq ft
Wooden Blind | sq ft
Zebra Blind | sq ft
Motorised Blind | sq ft
Window Curtain Cloth | metre
Blackout Curtain | piece
Sheer Curtain | piece
Designer Curtain | piece
Curtain Fabric | metre
Curtain Stitching | piece | service
Curtain Track | running ft
Curtain Rod | piece
Curtain Accessories | set
Curtain Installation | window | service
Blind Installation | piece | service`,
  },
  {
    name: "Sofa and Upholstery", kind: "goods",
    items: `Three-Seater Sofa | piece
Two-Seater Sofa | piece
Single-Seater Sofa | piece
L-Shaped Sofa | piece
Sectional Sofa | set
Recliner Sofa | piece
Sofa Set | set
Office Sofa | piece
Sofa Fabric | metre
Upholstery Fabric | metre
Sofa Cushion | piece
Cushion Covers | piece
Sofa Repair | job | service
Sofa Reupholstery | job | service
Sofa Restoration | job | service
Sofa Polishing | job | service`,
  },
  {
    name: "Office Furniture", kind: "goods",
    items: `Executive Office Chair | piece
Ergonomic Chair | piece
Revolving Chair | piece
Visitor Chair | piece
Conference Chair | piece
Office Table | piece
Executive Table | piece
Computer Table | piece
Workstation | piece
Conference Table | piece
Reception Desk | piece
Reception Chair | piece
Office Storage Cabinet | piece
Filing Cabinet | piece
Office Partition | sq ft
Meeting Room Furniture | set
Furniture Installation | job | service`,
  },
  {
    name: "Home Furniture", kind: "goods",
    items: `Bed | piece
Bedside Table | piece
Mattress | piece
Wardrobe | piece
Dressing Table | piece
Dining Table | piece
Dining Chair | piece
Coffee Table | piece
TV Unit | piece
Bookshelf | piece
Storage Cabinet | piece
Recliner | piece
Living Room Furniture | set
Bedroom Furniture | set
Dining Room Furniture | set`,
  },
  {
    name: "Cleaning Services", kind: "service",
    items: `Residential Deep Cleaning | sq ft
Office Deep Cleaning | sq ft
Commercial Deep Cleaning | sq ft
Carpet Cleaning | sq ft
Sofa Cleaning | seat
Mattress Cleaning | piece
Chair Cleaning | piece
Curtain Cleaning | piece
Floor Cleaning | sq ft
Tile Cleaning | sq ft
Upholstery Cleaning | piece
Move-In Cleaning | job
Move-Out Cleaning | job
Post-Construction Cleaning | sq ft
Regular Maintenance Cleaning | month`,
  },
  {
    name: "Installation, Repair and Maintenance", kind: "service",
    items: `Carpet Installation | sq ft
Carpet Removal | sq ft
Carpet Repair | job
Carpet Replacement | sq ft
Artificial Grass Installation | sq ft
Flooring Installation | sq ft
Wallpaper Installation | roll
Curtain Installation | window
Blind Installation | piece
Curtain Track Installation | piece
Sofa Repair | job
Furniture Repair | job
Furniture Assembly | job
Furniture Polishing | job
Furniture Restoration | job
Office Furniture Maintenance | job
Annual Maintenance Contract | year
Labour Charges | job
Transportation Charges | job
Site Visit Charges | visit
Other Services | job`,
  },
];

export type QuoteSeedItem = { name: string; unit: string; kind: string; description: string };

/** "Wall-to-Wall Carpet" inside a sentence: wall-to-wall carpet. Short forms such as PVC keep their capitals. */
const inSentence = (name: string) => name.split(" ").map((w) => (/^(PVC|SPC|TV|3D)$/.test(w) ? w : w.replace(/^L-Shaped$/, "L-shaped").replace(/^(?!L-)\S+$/, (x) => x.toLowerCase()))).join(" ");
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const seedItems = (c: Category): QuoteSeedItem[] =>
  c.items.split("\n").map((l) => {
    const [name, unit, kind = c.kind, own] = l.split("|").map((s) => s.trim());
    // A plain starting sentence. The real specification (quality, size, colour) is typed by staff.
    const plain = kind === "goods" ? `Supply of ${inSentence(name)}.` : /(Charges|Contract|Services)$/.test(name) ? "" : `${capital(inSentence(name))} work.`;
    return { name, unit, kind, description: own ?? plain };
  });

export const QUOTE_SUBJECTS = [
  "Quotation for Supply of Carpet with Installation",
  "Quotation for Supply of Roller Blind and Curtain",
  "Quotation for Artificial Grass Supply and Installation",
  "Quotation for Wallpaper Supply and Installation",
  "Quotation for Office Furniture",
  "Quotation for Home Furniture",
  "Quotation for Deep Cleaning Services",
  "Quotation for Flooring Work",
];

/** Starting templates: one for each ready-made subject. [category, item] */
export const QUOTE_TEMPLATES: { name: string; subject: string; items: [string, string][] }[] = [
  { name: "Carpet with installation", subject: QUOTE_SUBJECTS[0], items: [["Carpets", "Wall-to-Wall Carpet"], ["Carpets", "Carpet Underlay"], ["Installation, Repair and Maintenance", "Carpet Installation"]] },
  { name: "Roller blind and curtain", subject: QUOTE_SUBJECTS[1], items: [["Curtains and Blinds", "Roller Blind"], ["Curtains and Blinds", "Window Curtain Cloth"], ["Curtains and Blinds", "Curtain Stitching"], ["Curtains and Blinds", "Curtain Track"]] },
  { name: "Artificial grass", subject: QUOTE_SUBJECTS[2], items: [["Artificial Grass", "Artificial Grass"], ["Installation, Repair and Maintenance", "Artificial Grass Installation"]] },
  { name: "Wallpaper", subject: QUOTE_SUBJECTS[3], items: [["Wallpaper", "Designer Wallpaper"], ["Wallpaper", "Wallpaper Installation"]] },
  { name: "Office furniture", subject: QUOTE_SUBJECTS[4], items: [["Office Furniture", "Executive Office Chair"], ["Office Furniture", "Workstation"], ["Office Furniture", "Furniture Installation"]] },
  { name: "Home furniture", subject: QUOTE_SUBJECTS[5], items: [["Home Furniture", "Bed"], ["Home Furniture", "Wardrobe"], ["Home Furniture", "Dining Table"]] },
  { name: "Deep cleaning", subject: QUOTE_SUBJECTS[6], items: [["Cleaning Services", "Residential Deep Cleaning"]] },
  { name: "Flooring work", subject: QUOTE_SUBJECTS[7], items: [["Flooring", "SPC Flooring"], ["Flooring", "Flooring Installation"]] },
];

/** Company details given by the business on 16 December 2026. The state follows from the city. */
export const QUOTE_COMPANY = {
  companyName: "NEW MAHARAJA CARPETS",
  address: "7, Taltala Lane (G. Floor), Kolkata – 700014",
  state: "West Bengal",
  phone: "9830441961",
  email: "maharajacarpets1986@gmail.com",
};

/** Neutral starting terms that promise nothing. The business writes its own in Company Quotation Settings. */
export const QUOTE_TERMS = {
  intro: "Please find our quotation for the following products/services.",
  gstTerms: "GST is charged as shown above.",
  deliveryTerms: "As mutually agreed.",
  paymentTerms: "As mutually agreed.",
  installationTerms: "",
  otherTerms: "",
};
