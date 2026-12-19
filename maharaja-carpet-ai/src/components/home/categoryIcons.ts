import {
  Armchair,
  Sofa,
  Layers,
  Grid3x3,
  Sprout,
  PaintRoller,
  Blinds,
  Lamp,
  SprayCan,
  Building2,
  Sparkles,
  BedDouble,
  Hammer,
  Ruler,
  type LucideIcon,
} from "lucide-react";

/** Icon for each top-level product category (falls back to a lamp). */
export const productCategoryIcon: Record<string, LucideIcon> = {
  "office-furniture": Armchair,
  "home-furniture": Sofa,
  "carpets-rugs": Layers,
  flooring: Grid3x3,
  "artificial-grass": Sprout,
  "wallpaper-wall-decor": PaintRoller,
  "curtains-blinds": Blinds,
  "more-for-interiors": Lamp,
};

/** Icon for each service category. */
export const serviceCategoryIcon: Record<string, LucideIcon> = {
  "flooring-blinds-carpets": Layers,
  "home-deep-cleaning": SprayCan,
  "office-commercial-cleaning": Building2,
  "sofa-cleaning": Sofa,
  "carpet-cleaning": Sparkles,
  "mattress-upholstery-cleaning": BedDouble,
  "furniture-repair": Hammer,
  "installation-services": Ruler,
};

export const fallbackIcon = Lamp;
