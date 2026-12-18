/**
 * DEMO PRODUCTS: for testing the shop only.
 *
 * Every product here is saved with isDemo = true and shows a "Demo listing" badge.
 * Names, prices and specifications are EXAMPLES, not real offers. Warranty fields are
 * left empty on purpose (never invent warranties). Remove them all from
 * Admin → Products → "Remove all demo products" once real products are added.
 */

export type DemoVariant = { name: string; colour?: string; size?: string; price?: number; sale?: number; stock: number };
export type DemoProduct = {
  name: string;
  cat: string; // sub-category slug
  short: string;
  desc: string;
  price?: number; // rupees
  sale?: number;
  quote?: boolean;
  unit?: string;
  material?: string;
  colour?: string;
  dimensions?: string;
  size?: string;
  thickness?: string;
  install?: boolean;
  stock?: number;
  featured?: boolean;
  brand?: "a" | "b";
  img: string;
  tone: number;
  variants?: DemoVariant[];
  specs?: [string, string][];
};

export const demoProducts: DemoProduct[] = [
  // ── Office furniture ──────────────────────────────────────
  {
    name: "Ergonomic Mesh Office Chair",
    cat: "office-furniture-ergonomic-chairs",
    short: "Breathable mesh back with adjustable lumbar support and armrests.",
    desc: "A mid-back task chair for long working days. The mesh back lets air through, and seat height, armrests and lumbar support adjust to fit different people.",
    price: 12500, sale: 10990, material: "Mesh", colour: "Black", dimensions: "W 64 × D 62 × H 105–115 cm",
    stock: 24, featured: true, brand: "a", img: "chair", tone: 0,
    variants: [
      { name: "Black", colour: "Black", stock: 14 },
      { name: "Grey", colour: "Grey", stock: 10 },
    ],
    specs: [["Seat height", "45–55 cm"], ["Mechanism", "Synchro tilt with lock"], ["Base", "Nylon five-star base with castors"]],
  },
  {
    name: "Executive High-Back Leatherette Chair",
    cat: "office-furniture-executive-office-chairs",
    short: "High back, padded headrest and a broad seat for cabins and boardrooms.",
    desc: "A high-back executive chair with a padded headrest and thick cushioning, finished in easy-clean leatherette.",
    price: 18900, material: "Leatherette", colour: "Brown", dimensions: "W 68 × D 70 × H 118–126 cm",
    stock: 8, brand: "a", img: "chair", tone: 2,
    variants: [
      { name: "Brown", colour: "Brown", stock: 5 },
      { name: "Black", colour: "Black", stock: 3 },
    ],
    specs: [["Seat height", "47–55 cm"], ["Base", "Chrome five-star base"]],
  },
  {
    name: "Stackable Visitor Chair (Set of 2)",
    cat: "office-furniture-visitor-chairs",
    short: "Upholstered visitor chairs that stack for easy storage.",
    desc: "Compact visitor chairs for reception and meeting areas, with a cushioned seat and powder-coated frame.",
    price: 7800, unit: "set", material: "Fabric and steel", colour: "Blue", stock: 30, brand: "b", img: "chair", tone: 1,
  },
  {
    name: "Linear Workstation, 4-Seater",
    cat: "office-furniture-office-workstations",
    short: "Four-person workstation with privacy screens and cable management.",
    desc: "A linear workstation cluster for open offices. Desk sizes, screen heights and finishes can be configured, so it is priced on quotation.",
    quote: true, material: "Engineered wood and steel", colour: "Oak", install: true, featured: true, brand: "b", img: "desk", tone: 0,
    specs: [["Seating", "4 people"], ["Desk depth", "60 cm (other sizes on request)"]],
  },
  {
    name: "Height-Adjustable Standing Desk",
    cat: "office-furniture-height-adjustable-desks",
    short: "Electric sit-stand desk with memory presets.",
    desc: "An electric standing desk that moves between sitting and standing heights at the touch of a button.",
    price: 32000, sale: 28500, material: "Steel frame, laminate top", colour: "White", dimensions: "W 140 × D 70 cm, H 72–120 cm",
    stock: 6, install: true, brand: "a", img: "desk", tone: 2,
    variants: [
      { name: "140 × 70 cm, white top", colour: "White", size: "140 × 70 cm", stock: 4 },
      { name: "160 × 80 cm, walnut top", colour: "Walnut", size: "160 × 80 cm", price: 36500, stock: 2 },
    ],
  },
  {
    name: "Four-Drawer Steel Filing Cabinet",
    cat: "office-furniture-filing-cabinets",
    short: "Lockable filing cabinet for A4 and legal files.",
    desc: "A four-drawer steel cabinet with a central lock, full-extension drawers and file rails.",
    price: 14500, material: "Steel", colour: "Grey", dimensions: "W 47 × D 62 × H 132 cm", stock: 0, brand: "b", img: "cabinet", tone: 1,
  },

  // ── Sofas and home furniture ──────────────────────────────
  {
    name: "Aranya L-Shaped Fabric Sofa",
    cat: "home-furniture-l-shaped-sofas",
    short: "Six-seater L-shaped sofa with a reversible chaise.",
    desc: "A generous L-shaped sofa with deep seats and a chaise that can be placed on either side. Removable cushion covers make cleaning easier.",
    price: 74900, sale: 68900, material: "Fabric", colour: "Sage", dimensions: "W 290 × D 165 × H 86 cm",
    stock: 5, install: true, featured: true, brand: "a", img: "sofa", tone: 1,
    variants: [
      { name: "Sage", colour: "Sage", stock: 2 },
      { name: "Sand", colour: "Beige", stock: 2 },
      { name: "Charcoal", colour: "Grey", stock: 1 },
    ],
    specs: [["Seating", "6 people"], ["Frame", "Solid wood"], ["Cushion covers", "Removable"]],
  },
  {
    name: "Kaveri Three-Seater Sofa",
    cat: "home-furniture-three-seater-sofas",
    short: "Clean-lined three-seater with tapered wooden legs.",
    desc: "A compact three-seater suited to apartments, with firm seating and tapered legs.",
    price: 38500, material: "Fabric", colour: "Blue", dimensions: "W 205 × D 88 × H 84 cm", stock: 7, brand: "b", img: "sofa", tone: 0,
    variants: [
      { name: "Indigo", colour: "Blue", stock: 4 },
      { name: "Mustard", colour: "Yellow", stock: 3 },
    ],
  },
  {
    name: "Two-Seater Leather Recliner",
    cat: "home-furniture-recliner-sofas",
    short: "Manual recliner for two with a top-grain leather finish.",
    desc: "A two-seater with independent manual recliners for each seat.",
    price: 89000, material: "Leather", colour: "Brown", dimensions: "W 160 × D 95 × H 100 cm", stock: 2, brand: "a", img: "sofa", tone: 2,
  },
  {
    name: "Sofa-cum-Bed with Storage",
    cat: "home-furniture-sofa-cum-beds",
    short: "Pull-out sofa bed with storage under the seat.",
    desc: "A three-seater by day and a double bed by night, with storage space for bedding.",
    price: 42000, sale: 39500, material: "Fabric", colour: "Grey", stock: 4, brand: "b", img: "sofa", tone: 3,
  },
  {
    name: "Six-Seater Solid Wood Dining Table",
    cat: "home-furniture-dining-tables",
    short: "Dining table for six in solid wood with a natural finish.",
    desc: "A sturdy six-seater dining table. Chairs are sold separately.",
    price: 46000, material: "Solid wood", colour: "Walnut", dimensions: "W 180 × D 90 × H 76 cm", stock: 3, install: true, brand: "a", img: "table", tone: 0,
  },
  {
    name: "Queen Bed with Hydraulic Storage",
    cat: "home-furniture-beds",
    short: "Upholstered queen bed with full under-bed storage.",
    desc: "An upholstered bed with a hydraulic lift that opens the full storage area beneath the mattress.",
    price: 52000, material: "Engineered wood and fabric", colour: "Beige", size: "Queen", stock: 3, install: true, brand: "b", img: "bed", tone: 1,
    variants: [
      { name: "Queen (152 × 198 cm)", size: "Queen", colour: "Beige", stock: 2 },
      { name: "King (182 × 198 cm)", size: "King", colour: "Beige", price: 58000, stock: 1 },
    ],
  },

  // ── Carpets and rugs ──────────────────────────────────────
  {
    name: "Commercial Carpet Tiles, Loop Pile",
    cat: "carpets-rugs-carpet-tiles",
    short: "50 × 50 cm carpet tiles for offices, sold by area.",
    desc: "Hard-wearing loop-pile carpet tiles for offices and commercial spaces. Damaged tiles can be replaced individually.",
    price: 95, unit: "sq ft", material: "Nylon", colour: "Grey", size: "50 × 50 cm tiles", install: true, stock: 4000, featured: true, brand: "a", img: "carpet", tone: 1,
    variants: [
      { name: "Graphite", colour: "Grey", stock: 2500 },
      { name: "Moss", colour: "Green", stock: 1500 },
    ],
    specs: [["Backing", "Bitumen"], ["Suitable for", "Offices, conference rooms"]],
  },
  {
    name: "Wall-to-Wall Residential Carpet",
    cat: "carpets-rugs-wall-to-wall-carpets",
    short: "Soft cut-pile carpet, measured and fitted to your room.",
    desc: "Wall-to-wall carpet for bedrooms and living rooms. We measure the room, supply the carpet and underlay, and fit it.",
    quote: true, material: "Polypropylene", colour: "Beige", install: true, brand: "b", img: "carpet", tone: 0,
  },
  {
    name: "Hand-Tufted Wool Area Rug",
    cat: "carpets-rugs-area-rugs",
    short: "Hand-tufted wool rug with a geometric border.",
    desc: "A hand-tufted wool rug that adds warmth to living rooms and bedrooms.",
    price: 18500, sale: 15900, material: "Wool", colour: "Ivory", stock: 6, brand: "a", img: "rug", tone: 2,
    variants: [
      { name: "160 × 230 cm", size: "160 × 230 cm", stock: 4 },
      { name: "200 × 300 cm", size: "200 × 300 cm", price: 27500, sale: 24900, stock: 2 },
    ],
  },
  {
    name: "Anti-Slip Entrance Mat",
    cat: "carpets-rugs-entrance-mats",
    short: "Heavy-duty entrance mat that traps dirt and moisture.",
    desc: "A rubber-backed entrance mat for homes, offices and shops.",
    price: 1450, material: "Polypropylene and rubber", colour: "Black", size: "60 × 90 cm", stock: 60, brand: "b", img: "rug", tone: 3,
  },

  // ── Flooring ──────────────────────────────────────────────
  {
    name: "SPC Click Flooring, Oak Finish",
    cat: "flooring-spc-flooring",
    short: "Rigid, waterproof SPC planks with a click-lock system.",
    desc: "Stone-plastic composite planks that click together over most flat floors. Suitable for living areas, bedrooms and offices.",
    price: 145, sale: 129, unit: "sq ft", material: "SPC", colour: "Oak", thickness: "5 mm", install: true, stock: 3000, featured: true, brand: "a", img: "floor", tone: 2,
    variants: [
      { name: "Natural oak", colour: "Oak", stock: 2000 },
      { name: "Smoked oak", colour: "Brown", stock: 1000 },
    ],
    specs: [["Plank size", "1220 × 180 mm"], ["Wear layer", "0.3 mm"], ["Installation", "Floating, click-lock"]],
  },
  {
    name: "Laminate Flooring, Walnut",
    cat: "flooring-laminate-flooring",
    short: "8 mm laminate planks with a textured walnut look.",
    desc: "Laminate flooring for bedrooms and living rooms, installed over foam underlay.",
    price: 85, unit: "sq ft", material: "HDF laminate", colour: "Walnut", thickness: "8 mm", install: true, stock: 2500, brand: "b", img: "floor", tone: 0,
  },
  {
    name: "Vinyl Sheet Flooring",
    cat: "flooring-vinyl-flooring",
    short: "Seamless vinyl roll flooring for kitchens, clinics and offices.",
    desc: "Vinyl sheet flooring with few seams, easy to clean and suited to busy spaces.",
    price: 60, unit: "sq ft", material: "Vinyl", colour: "Grey", thickness: "2 mm", install: true, stock: 5000, brand: "a", img: "floor", tone: 1,
  },
  {
    name: "Interlocking Gym Rubber Tiles",
    cat: "flooring-gym-flooring",
    short: "Shock-absorbing rubber tiles for home and commercial gyms.",
    desc: "Interlocking rubber tiles that protect the floor under weights and equipment.",
    price: 140, unit: "sq ft", material: "Rubber", colour: "Black", thickness: "15 mm", stock: 1200, brand: "b", img: "floor", tone: 3,
  },
  {
    name: "Aluminium Flooring Transition Strip",
    cat: "flooring-flooring-accessories",
    short: "Joins two floors of different heights neatly at doorways.",
    desc: "A transition profile for doorways between flooring types.",
    price: 450, material: "Aluminium", colour: "Silver", size: "2.7 m length", stock: 80, brand: "a", img: "accessory", tone: 0,
  },

  // ── Artificial grass ──────────────────────────────────────
  {
    name: "Balcony Artificial Grass, 25 mm",
    cat: "artificial-grass-balcony-grass",
    short: "Soft, UV-stabilised grass for balconies and terraces.",
    desc: "A soft 25 mm artificial grass that drains water through its backing. Cut to size for balconies.",
    price: 65, sale: 55, unit: "sq ft", material: "Polyethylene", colour: "Green", thickness: "25 mm", install: true, stock: 6000, featured: true, brand: "a", img: "grass", tone: 1,
    variants: [
      { name: "25 mm", size: "25 mm", stock: 4000 },
      { name: "35 mm", size: "35 mm", price: 85, sale: 75, stock: 2000 },
    ],
  },
  {
    name: "Football Turf, 50 mm",
    cat: "artificial-grass-sports-and-football-turf",
    short: "Sports turf for football and multi-sport grounds.",
    desc: "A 50 mm turf system for football pitches, supplied with infill and installed on a prepared base. Priced per project.",
    quote: true, unit: "sq ft", material: "Polyethylene", colour: "Green", thickness: "50 mm", install: true, brand: "b", img: "grass", tone: 3,
  },
  {
    name: "Vertical Green Wall Panel",
    cat: "artificial-grass-vertical-grass-panels",
    short: "Interlocking panels of artificial foliage for walls.",
    desc: "Panels of mixed artificial foliage that interlock to cover feature walls indoors or outdoors.",
    price: 1250, unit: "panel", material: "Polyethylene", colour: "Green", size: "50 × 50 cm", install: true, stock: 200, brand: "a", img: "grass", tone: 2,
  },

  // ── Wallpaper and wall panels ─────────────────────────────
  {
    name: "Textured Linen-Look Wallpaper",
    cat: "wallpaper-wall-decor-textured-wallpaper",
    short: "Subtle linen texture in a washable vinyl finish.",
    desc: "A textured wallpaper with a soft linen look. Each roll covers about 57 sq ft.",
    price: 2400, unit: "roll", material: "Vinyl", colour: "Beige", size: "0.53 × 10 m roll", install: true, stock: 150, featured: true, brand: "a", img: "wallpaper", tone: 0,
    variants: [
      { name: "Sand", colour: "Beige", stock: 90 },
      { name: "Mist", colour: "Grey", stock: 60 },
    ],
  },
  {
    name: "Geometric Arch Wallpaper",
    cat: "wallpaper-wall-decor-geometric-wallpaper",
    short: "Repeating arch pattern for feature walls.",
    desc: "A bold geometric wallpaper for living rooms, cafés and reception walls.",
    price: 2800, sale: 2450, unit: "roll", material: "Non-woven", colour: "Green", size: "0.53 × 10 m roll", install: true, stock: 80, brand: "b", img: "wallpaper", tone: 1,
  },
  {
    name: "Custom-Printed Wall Mural",
    cat: "wallpaper-wall-decor-wall-murals",
    short: "Your own image or design, printed to fit the wall.",
    desc: "A mural printed to the exact size of your wall from your own artwork or from our design library.",
    quote: true, material: "Non-woven", install: true, brand: "a", img: "wallpaper", tone: 3,
  },
  {
    name: "Fluted WPC Wall Panel",
    cat: "wallpaper-wall-decor-fluted-panels",
    short: "Fluted panels for TV walls, headboards and reception desks.",
    desc: "Water-resistant WPC panels with a fluted profile.",
    price: 1650, unit: "panel", material: "WPC", colour: "Teak", size: "2.9 m × 160 mm", install: true, stock: 300, brand: "b", img: "wallpaper", tone: 2,
  },

  // ── Curtains and blinds ───────────────────────────────────
  {
    name: "Blackout Curtains, Pair",
    cat: "curtains-blinds-blackout-curtains",
    short: "Lined curtains that block most outside light.",
    desc: "Lined blackout curtains for bedrooms and media rooms, sold as a pair with eyelet heading.",
    price: 3900, sale: 3400, unit: "set", material: "Polyester", colour: "Grey", stock: 40, brand: "a", img: "curtain", tone: 0,
    variants: [
      { name: "7 ft drop", size: "7 ft", stock: 25 },
      { name: "9 ft drop", size: "9 ft", price: 4600, sale: 4100, stock: 15 },
    ],
  },
  {
    name: "Sheer Voile Curtains, Pair",
    cat: "curtains-blinds-sheer-curtains",
    short: "Light, airy sheers that soften daylight.",
    desc: "Sheer curtains that keep rooms bright while adding privacy.",
    price: 2200, unit: "set", material: "Polyester voile", colour: "White", stock: 50, brand: "b", img: "curtain", tone: 2,
  },
  {
    name: "Made-to-Measure Roller Blind",
    cat: "curtains-blinds-roller-blinds",
    short: "Roller blind priced by window area.",
    desc: "A plain roller blind made to your window size, available in light-filtering and blackout fabrics.",
    price: 95, unit: "sq ft", material: "Polyester", colour: "White", install: true, stock: 1000, brand: "a", img: "blind", tone: 0,
    variants: [
      { name: "Light filtering", colour: "White", stock: 600 },
      { name: "Blackout", colour: "Grey", price: 120, stock: 400 },
    ],
  },
  {
    name: "Zebra Blind",
    cat: "curtains-blinds-zebra-blinds",
    short: "Alternating sheer and solid bands for adjustable light.",
    desc: "A dual-layer zebra blind. Slide the bands to switch between view-through and privacy.",
    price: 140, unit: "sq ft", material: "Polyester", colour: "Beige", install: true, stock: 800, featured: true, brand: "b", img: "blind", tone: 2,
  },
  {
    name: "Motorised Roller Blind",
    cat: "curtains-blinds-motorised-blinds",
    short: "Remote-controlled roller blind with a quiet motor.",
    desc: "A motorised roller blind operated by remote. Motor type, power supply and fabric are chosen after a site visit, so it is priced on quotation.",
    quote: true, material: "Polyester", colour: "Grey", install: true, featured: true, brand: "a", img: "blind", tone: 3,
    specs: [["Control", "Remote; app control on request"], ["Power", "Mains or rechargeable (confirmed at site visit)"]],
  },
  {
    name: "Motorised Curtain Track",
    cat: "curtains-blinds-curtain-tracks-and-accessories",
    short: "Silent motorised track for heavy curtains.",
    desc: "A motorised curtain track cut to length for your window. Priced after measurement.",
    quote: true, material: "Aluminium", colour: "White", install: true, brand: "b", img: "accessory", tone: 1,
  },
  {
    name: "Curtain Rod Set with Brackets",
    cat: "curtains-blinds-curtain-tracks-and-accessories",
    short: "Metal curtain rod with brackets, finials and rings.",
    desc: "A complete curtain rod kit for one window.",
    price: 1850, unit: "set", material: "Metal", colour: "Gold", size: "5 ft", stock: 45, brand: "a", img: "accessory", tone: 2,
    variants: [
      { name: "5 ft", size: "5 ft", stock: 25 },
      { name: "7 ft", size: "7 ft", price: 2250, stock: 20 },
    ],
  },
];

export const demoFaqs = [
  {
    question: "What is the difference between buying, booking and requesting a quote?",
    answer:
      "Products with a price can be bought online. Services with a fixed scope, such as sofa or carpet cleaning, can be booked. Work that depends on your space, such as flooring, wallpaper, motorised blinds or custom furniture, needs a quotation so we can measure and price it accurately.",
  },
  {
    question: "Why do some products say “Price on request”?",
    answer:
      "Made-to-measure and project items depend on your measurements and choices. Request a quote and we will send an itemised price once we know your requirements.",
  },
  {
    question: "Are prices inclusive of GST?",
    answer:
      "Each product page states whether its price includes GST. Your invoice shows the GST amount separately.",
  },
  {
    question: "Can you install what I buy?",
    answer:
      "Products marked “Installation available” can be installed by our team. Installation charges, if any, are confirmed in your quotation or order.",
  },
];
