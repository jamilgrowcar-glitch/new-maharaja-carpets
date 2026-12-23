/**
 * Example photos for category pages: category slug -> file in public/demo-photos.
 *
 * All are free-licence photos credited in public/demo-photos/CREDITS.md. They show the kind of product, not the
 * shop's own stock. A category is listed only when a photo really shows it; the others keep a plain text link.
 */
const FILES: Record<string, string> = {
  flooring: "laminate-flooring-walnut-2",
  "flooring-vinyl-flooring": "vinyl-sheet-flooring-2",
  "flooring-laminate-flooring": "laminate-flooring-walnut-3",
  "flooring-spc-flooring": "spc-click-flooring-oak-finish-1",
  "flooring-wooden-flooring": "spc-click-flooring-oak-finish-2",
  "flooring-carpet-flooring": "commercial-carpet-tiles-loop-pile-1",
  "flooring-rubber-flooring": "interlocking-gym-rubber-tiles-1",
  "flooring-gym-flooring": "interlocking-gym-rubber-tiles-2",
  "flooring-outdoor-decking": "laminate-flooring-walnut-1",

  "curtains-blinds": "motorised-curtain-track-1",
  "curtains-blinds-venetian-blinds": "zebra-blind-1",
  "curtains-blinds-wooden-blinds": "made-to-measure-roller-blind-1",
  "curtains-blinds-vertical-blinds": "zebra-blind-3",
  "curtains-blinds-sheer-curtains": "sheer-voile-curtains-pair-1",
  "curtains-blinds-blackout-curtains": "motorised-curtain-track-3",
  "curtains-blinds-hotel-curtains": "blackout-curtains-pair-3",
  "curtains-blinds-curtain-tracks-and-accessories": "curtain-rod-set-with-brackets-2",

  "carpets-rugs": "hand-tufted-wool-area-rug-3",
  "carpets-rugs-office-carpets": "commercial-carpet-tiles-loop-pile-3",
  "carpets-rugs-commercial-carpets": "commercial-carpet-tiles-loop-pile-2",
  "carpets-rugs-wall-to-wall-carpets": "wall-to-wall-residential-carpet-2",
  "carpets-rugs-carpet-tiles": "commercial-carpet-tiles-loop-pile-1",
  "carpets-rugs-luxury-rugs": "hand-tufted-wool-area-rug-1",
  "carpets-rugs-area-rugs": "hand-tufted-wool-area-rug-3",
  "carpets-rugs-entrance-mats": "anti-slip-entrance-mat-1",

  "artificial-grass": "balcony-artificial-grass-25-mm-3",
  "artificial-grass-artificial-grass-rolls": "balcony-artificial-grass-25-mm-1",
  "artificial-grass-garden-turf": "balcony-artificial-grass-25-mm-3",
  "artificial-grass-sports-and-football-turf": "football-turf-50-mm-3",
  "artificial-grass-artificial-green-walls": "vertical-green-wall-panel-3",
  "artificial-grass-vertical-grass-panels": "vertical-green-wall-panel-1",

  "wallpaper-wall-decor": "custom-printed-wall-mural-2",
  "wallpaper-wall-decor-textured-wallpaper": "geometric-arch-wallpaper-2",
  "wallpaper-wall-decor-geometric-wallpaper": "geometric-arch-wallpaper-1",
  "wallpaper-wall-decor-wall-murals": "custom-printed-wall-mural-1",
  "wallpaper-wall-decor-wpc-panels": "fluted-wpc-wall-panel-2",
  "wallpaper-wall-decor-fluted-panels": "fluted-wpc-wall-panel-1",

  "office-furniture": "linear-workstation-4-seater-2",
  "office-furniture-executive-office-chairs": "executive-high-back-leatherette-chair-3",
  "office-furniture-ergonomic-chairs": "ergonomic-mesh-office-chair-3",
  "office-furniture-mesh-chairs": "ergonomic-mesh-office-chair-2",
  "office-furniture-visitor-chairs": "stackable-visitor-chair-set-of-2-1",
  "office-furniture-computer-tables": "height-adjustable-standing-desk-2",
  "office-furniture-office-workstations": "linear-workstation-4-seater-1",
  "office-furniture-height-adjustable-desks": "height-adjustable-standing-desk-3",
  "office-furniture-filing-cabinets": "four-drawer-steel-filing-cabinet-2",
  "office-furniture-office-partitions": "linear-workstation-4-seater-3",

  "home-furniture": "kaveri-three-seater-sofa-2",
  "home-furniture-l-shaped-sofas": "aranya-l-shaped-fabric-sofa-1",
  "home-furniture-sectional-sofas": "aranya-l-shaped-fabric-sofa-2",
  "home-furniture-three-seater-sofas": "sofa-cum-bed-with-storage-2",
  "home-furniture-fabric-sofas": "kaveri-three-seater-sofa-1",
  "home-furniture-leather-sofas": "two-seater-leather-recliner-3",
  "home-furniture-beds": "queen-bed-with-hydraulic-storage-1",
  "home-furniture-dining-tables": "six-seater-solid-wood-dining-table-3",
  "home-furniture-dining-chairs": "six-seater-solid-wood-dining-table-2",
};

export const categoryPhotoSlugs = Object.keys(FILES);

/** Address of the example photo for a category, or null when none fits. */
export const categoryPhoto = (slug: string) => (Object.hasOwn(FILES, slug) ? `/demo-photos/${FILES[slug]}.jpg` : null);
