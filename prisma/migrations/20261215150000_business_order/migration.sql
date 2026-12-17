-- Puts services and products in the order of the business: flooring, blinds and carpets, then installation and
-- interiors, then furniture, then cleaning. Only moves and renumbers rows; nothing is deleted. On an empty database it does nothing.

-- A group of its own for flooring, blinds and carpets (these services were part of "Installation & Interior Solutions").
INSERT INTO "ServiceCategory" ("name", "slug", "division", "summary", "description", "sortOrder", "isActive", "seoTitle", "seoDescription", "createdAt", "updatedAt")
SELECT 'Flooring, Blinds & Carpets', 'flooring-blinds-carpets', 'flooring', 'Floors, blinds, curtains, carpets and artificial grass, supplied and fitted.', '', 0, 1, '', '',
       strftime('%Y-%m-%dT%H:%M:%S.000+00:00', 'now'), strftime('%Y-%m-%dT%H:%M:%S.000+00:00', 'now')
WHERE EXISTS (SELECT 1 FROM "ServiceCategory" WHERE "slug" = 'installation-services')
  AND NOT EXISTS (SELECT 1 FROM "ServiceCategory" WHERE "slug" = 'flooring-blinds-carpets');

-- Move the eight services. Their web addresses and past bookings stay the same.
UPDATE "Service"
SET "categoryId" = (SELECT "id" FROM "ServiceCategory" WHERE "slug" = 'flooring-blinds-carpets'),
    "sortOrder" = CASE "slug"
      WHEN 'installation-services-pvc-and-spc-flooring-installation' THEN 0
      WHEN 'installation-services-wooden-flooring-installation' THEN 1
      WHEN 'installation-services-blind-installation' THEN 2
      WHEN 'installation-services-carpet-supply-and-installation' THEN 3
      WHEN 'installation-services-artificial-grass-supply-and-installation' THEN 4
      WHEN 'installation-services-curtain-installation' THEN 5
      WHEN 'installation-services-motorised-curtain-installation' THEN 6
      ELSE 7 END
WHERE "slug" IN (
    'installation-services-pvc-and-spc-flooring-installation', 'installation-services-wooden-flooring-installation',
    'installation-services-blind-installation', 'installation-services-carpet-supply-and-installation',
    'installation-services-artificial-grass-supply-and-installation', 'installation-services-curtain-installation',
    'installation-services-motorised-curtain-installation', 'installation-services-outdoor-decking-installation')
  AND EXISTS (SELECT 1 FROM "ServiceCategory" WHERE "slug" = 'flooring-blinds-carpets');

-- The old text also listed what has moved. Changed only if it was never edited.
UPDATE "ServiceCategory" SET "summary" = 'Wallpaper, wall panels, glass film, office furniture set-up and interior refurbishment.'
WHERE "slug" = 'installation-services' AND "summary" = 'Supply and fitting of carpets, flooring, grass, wallpaper, panels, curtains and blinds.';

UPDATE "ServiceCategory" SET "sortOrder" = CASE "slug"
  WHEN 'flooring-blinds-carpets' THEN 0 WHEN 'installation-services' THEN 1 WHEN 'furniture-repair' THEN 2
  WHEN 'home-deep-cleaning' THEN 3 WHEN 'office-commercial-cleaning' THEN 4 WHEN 'sofa-cleaning' THEN 5
  WHEN 'carpet-cleaning' THEN 6 WHEN 'mattress-upholstery-cleaning' THEN 7 ELSE "sortOrder" + 8 END;

UPDATE "Category" SET "sortOrder" = CASE "slug"
  WHEN 'flooring' THEN 0 WHEN 'curtains-blinds' THEN 1 WHEN 'carpets-rugs' THEN 2 WHEN 'artificial-grass' THEN 3
  WHEN 'wallpaper-wall-decor' THEN 4 WHEN 'more-for-interiors' THEN 5 WHEN 'office-furniture' THEN 6 WHEN 'home-furniture' THEN 7
  ELSE "sortOrder" + 8 END
WHERE "parentId" IS NULL;

-- The line under the logo in the footer, and the About text, only where they still have the standard words.
UPDATE "SiteSetting" SET "tagline" = 'Flooring, blinds, carpets, interiors, furniture and cleaning' WHERE "tagline" = 'Cleaning, furniture and interior solutions';
UPDATE "SiteContent"
SET "value" = replace(replace("value",
  ' brings cleaning, furniture, flooring and interior work together under one roof', ' brings flooring, blinds, carpets, interior work, furniture and cleaning together under one roof'),
  'You can buy furniture and interior products, book cleaning and repair services, or ask', 'You can buy flooring, interior products and furniture, book installation, repair and cleaning services, or ask')
WHERE "key" = 'about.body';