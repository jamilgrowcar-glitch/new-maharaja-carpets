/**
 * Starting catalogue STRUCTURE taken from the business brief.
 * These are category and service NAMES only: no prices, specifications,
 * ratings or claims are invented here. Everything is editable later in admin.
 */

export type CategorySeed = {
  name: string;
  slug: string;
  description: string;
  showInNav?: boolean;
  children: string[];
};

export const productCategories: CategorySeed[] = [
  {
    name: "Flooring",
    slug: "flooring",
    description: "PVC, vinyl, SPC, laminate, wooden, rubber and sports flooring with accessories.",
    children: [
      "PVC Flooring", "Vinyl Flooring", "LVT Flooring", "SPC Flooring", "Laminate Flooring",
      "Wooden Flooring", "Carpet Flooring", "Rubber Flooring", "Gym Flooring", "Sports Flooring",
      "Anti-Slip Flooring", "Outdoor Decking", "Flooring Accessories",
    ],
  },
  {
    name: "Curtains & Blinds",
    slug: "curtains-blinds",
    description: "Blinds and curtains made to measure, from roller and zebra blinds to motorised systems.",
    children: [
      "Roller Blinds", "Zebra Blinds", "Roman Blinds", "Vertical Blinds", "Venetian Blinds",
      "Wooden Blinds", "Motorised Blinds", "Blackout Blinds", "Sunscreen Blinds", "Sheer Curtains",
      "Blackout Curtains", "Luxury Curtains", "Hotel Curtains", "Office Curtains",
      "Curtain Tracks & Accessories",
    ],
  },
  {
    name: "Carpets & Rugs",
    slug: "carpets-rugs",
    description: "Residential, office and commercial carpets, carpet tiles, rugs and mats.",
    children: [
      "Residential Carpets", "Office Carpets", "Commercial Carpets", "Wall-to-Wall Carpets",
      "Carpet Tiles", "Modular Carpets", "Luxury Rugs", "Area Rugs", "Staircase Carpets",
      "Prayer Carpets", "Entrance Mats", "Outdoor Carpets", "Artificial Grass Carpets",
    ],
  },
  {
    name: "Artificial Grass & Turf",
    slug: "artificial-grass",
    description: "Grass for balconies, terraces, gardens, play areas and sports, plus green walls.",
    children: [
      "Artificial Grass Rolls", "Balcony Grass", "Terrace Grass", "Garden Turf", "Landscape Grass",
      "Rooftop Grass", "Indoor Decorative Grass", "Playground Turf", "Sports & Football Turf",
      "Artificial Green Walls", "Vertical Grass Panels", "Pet-Friendly Turf", "Installation Accessories",
    ],
  },
  {
    name: "Wallpaper & Wall Decor",
    slug: "wallpaper-wall-decor",
    description: "Wallpapers, murals and decorative wall panels for homes, offices and hotels.",
    children: [
      "Luxury Wallpaper", "3D Wallpaper", "Textured Wallpaper", "Vinyl Wallpaper", "Fabric Wallpaper",
      "Non-Woven Wallpaper", "Floral Wallpaper", "Geometric Wallpaper", "Marble-Effect Wallpaper",
      "Wood-Effect Wallpaper", "Kids' Wallpaper", "Office Wallpaper", "Hotel Wallpaper",
      "Custom-Printed Wallpaper", "Wall Murals", "PVC Wall Panels", "WPC Panels", "Fluted Panels",
      "Acoustic Panels", "Decorative Wall Sheets",
    ],
  },
  {
    name: "More for Interiors",
    slug: "more-for-interiors",
    description: "Decor accessories, films, lighting, cleaning supplies, fabrics and furniture parts.",
    children: [
      "Interior Decoration Accessories", "Window Films", "Glass Films", "Acoustic Products",
      "Decorative Lighting", "Balcony Accessories", "Cleaning Equipment", "Cleaning Materials",
      "Furniture Accessories", "Upholstery Fabrics", "Sofa Cushions", "Furniture Replacement Parts",
    ],
  },
  {
    name: "Office Furniture",
    slug: "office-furniture",
    showInNav: true,
    description: "Chairs, desks, workstations, conference and storage furniture for offices of every size.",
    children: [
      "Executive Office Chairs", "Ergonomic Chairs", "Mesh Chairs", "Visitor Chairs",
      "Conference Room Chairs", "Reception Chairs", "Computer Tables", "Executive Desks",
      "Office Workstations", "Height-Adjustable Desks", "Conference Tables", "Reception Counters",
      "Office Storage Cabinets", "Filing Cabinets", "Meeting Room Furniture",
      "Modular Office Furniture", "Office Partitions", "Office Accessories",
    ],
  },
  {
    name: "Home Furniture",
    slug: "home-furniture",
    showInNav: true,
    description: "Sofas, beds, dining and storage furniture for living rooms, bedrooms and outdoors.",
    children: [
      "L-Shaped Sofas", "Sectional Sofas", "Three-Seater Sofas", "Two-Seater Sofas",
      "Recliner Sofas", "Sofa-cum-Beds", "Luxury Sofa Sets", "Fabric Sofas", "Leather Sofas",
      "Beds", "Mattresses", "Dining Tables", "Dining Chairs", "Coffee Tables", "Side Tables",
      "TV Units", "Wardrobes", "Cabinets", "Shoe Racks", "Bookshelves", "Storage Furniture",
      "Outdoor Furniture",
    ],
  },
];

export type ServiceCategorySeed = {
  name: string;
  slug: string;
  division: "flooring" | "installation" | "furniture" | "cleaning";
  summary: string;
  bookingMode: "book" | "quote";
  /** Start of its services' web addresses when they differ from the group's own (these services used to be in another group). */
  serviceSlugPrefix?: string;
  services: string[];
};

export const serviceCategories: ServiceCategorySeed[] = [
  {
    name: "Flooring, Blinds & Carpets",
    slug: "flooring-blinds-carpets",
    division: "flooring",
    bookingMode: "quote",
    serviceSlugPrefix: "installation-services",
    summary: "Floors, blinds, curtains, carpets and artificial grass, supplied and fitted.",
    services: [
      "PVC & SPC Flooring Installation", "Wooden Flooring Installation", "Blind Installation",
      "Carpet Supply & Installation", "Artificial Grass Supply & Installation", "Curtain Installation",
      "Motorised Curtain Installation", "Outdoor Decking Installation",
    ],
  },
  {
    name: "Installation & Interior Solutions",
    slug: "installation-services",
    division: "installation",
    bookingMode: "quote",
    summary: "Wallpaper, wall panels, glass film, office furniture set-up and interior refurbishment.",
    services: [
      "Wallpaper Installation", "Wallpaper Removal", "Wall Panel Installation", "Acoustic Panel Installation",
      "Glass Film Installation", "Office Furniture Installation", "Office Workstation Setup",
      "Balcony & Terrace Decoration", "Interior Refurbishment",
    ],
  },
  {
    name: "Furniture Repair & Maintenance",
    slug: "furniture-repair",
    division: "furniture",
    bookingMode: "quote",
    summary: "Sofa repair and reupholstery, chair and table repair, polishing, assembly and relocation.",
    services: [
      "Sofa Repair", "Sofa Reupholstery", "Fabric Replacement", "Leather Repair", "Cushion Replacement",
      "Sofa Foam Replacement", "Recliner Repair", "Chair Repair", "Office Chair Repair", "Table Repair",
      "Furniture Polishing", "Wooden Furniture Restoration", "Furniture Assembly",
      "Furniture Installation", "Furniture Relocation", "Furniture Maintenance Contracts",
    ],
  },
  {
    name: "Home Deep Cleaning",
    slug: "home-deep-cleaning",
    division: "cleaning",
    bookingMode: "book",
    summary: "Apartments, villas, kitchens, bathrooms and move-in or post-renovation cleaning.",
    services: [
      "Complete Home Cleaning", "Apartment Cleaning", "Villa Cleaning", "Kitchen Deep Cleaning",
      "Bathroom Deep Cleaning", "Bedroom Cleaning", "Living Room Cleaning", "Balcony Cleaning",
      "Window & Glass Cleaning", "Floor Cleaning", "Tile & Grout Cleaning", "Move-In Cleaning",
      "Move-Out Cleaning", "Post-Construction Cleaning", "Post-Renovation Cleaning",
    ],
  },
  {
    name: "Office & Commercial Cleaning",
    slug: "office-commercial-cleaning",
    division: "cleaning",
    bookingMode: "quote",
    summary: "Offices, hotels, restaurants, showrooms, clinics and schools, one-time or on contract.",
    services: [
      "Corporate Office Cleaning", "Commercial Building Cleaning", "Hotel Cleaning",
      "Restaurant Cleaning", "Showroom Cleaning", "Retail Store Cleaning", "Hospital & Clinic Cleaning",
      "School & University Cleaning", "Conference Room Cleaning", "Reception Area Cleaning",
      "Workstation Cleaning", "Office Chair Cleaning", "Glass Partition Cleaning", "Washroom Cleaning",
      "Pantry Cleaning", "Floor Scrubbing & Polishing", "Periodic Maintenance Cleaning",
      "Annual Maintenance Cleaning Contracts",
    ],
  },
  {
    name: "Sofa Cleaning",
    slug: "sofa-cleaning",
    division: "cleaning",
    bookingMode: "book",
    summary: "Fabric, leather, recliner and sectional sofas, with stain and odour treatment.",
    services: [
      "Fabric Sofa Cleaning", "Leather Sofa Cleaning", "Recliner Cleaning", "L-Shaped Sofa Cleaning",
      "Sectional Sofa Cleaning", "Cushion Cleaning", "Stain Removal", "Odour Treatment",
      "Deep Extraction Cleaning",
    ],
  },
  {
    name: "Carpet Cleaning",
    slug: "carpet-cleaning",
    division: "cleaning",
    bookingMode: "book",
    summary: "Home, office and commercial carpets, tiles and rugs, wool or synthetic.",
    services: [
      "Residential Carpet Cleaning", "Office Carpet Cleaning", "Commercial Carpet Cleaning",
      "Carpet Tile Cleaning", "Rug Cleaning", "Wool Carpet Cleaning", "Synthetic Carpet Cleaning",
      "Carpet Stain Removal", "Carpet Odour Treatment", "Carpet Maintenance",
    ],
  },
  {
    name: "Mattress & Upholstery Cleaning",
    slug: "mattress-upholstery-cleaning",
    division: "cleaning",
    bookingMode: "book",
    summary: "Mattresses, chairs, curtains, headboards, partitions and stone floors.",
    services: [
      "Mattress Cleaning", "Dining Chair Cleaning", "Office Chair Deep Cleaning",
      "Conference Chair Cleaning", "Curtain Cleaning", "Headboard Cleaning", "Upholstery Cleaning",
      "Fabric Partition Cleaning", "Floor Polishing", "Marble & Granite Cleaning",
      "Tile & Grout Restoration",
    ],
  },
];
