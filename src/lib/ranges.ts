/** Where each part of the "What we do" list leads. The words are edited in Admin > Website content > Services page (services.range1 to 9). */
export const RANGE_LINKS = [
  "/shop/carpets-rugs", "/shop/flooring-vinyl-flooring", "/shop/flooring", "/services/installation-services", "/shop/curtains-blinds",
  "/shop/wallpaper-wall-decor", "/shop/carpets-rugs-entrance-mats", "/services/furniture-repair", "/services#div-cleaning",
] as const;

/** The nine parts with their words, in order. One without a title is left out. */
export const ranges = (t: (key: string) => string) =>
  RANGE_LINKS.map((href, i) => ({ href, title: t(`services.range${i + 1}.title`), text: t(`services.range${i + 1}.text`) })).filter((r) => r.title);
