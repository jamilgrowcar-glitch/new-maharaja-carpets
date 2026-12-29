/**
 * What customers may see and buy: published products that are real.
 *
 * Demo products (isDemo) have made-up names, prices and stock photos. They stay in admin until someone removes them,
 * but no public page, search, cart or order may offer them. Use this instead of { isPublished: true }.
 */
export const FOR_SALE = { isPublished: true, isDemo: false } as const;
