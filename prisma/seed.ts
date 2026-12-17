/**
 * Fills an empty database with the starting structure:
 *   - site settings (placeholder brand, contact details from .env)
 *   - product category tree from the brief
 *   - service categories and services from the brief
 *
 * Safe to run more than once: existing rows are updated, not duplicated.
 * Run with:  npm run db:seed
 */
import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import bcrypt from "bcryptjs";
import { productCategories, serviceCategories } from "./seed-data";
import { demoFaqs } from "./demo-products";
import { DEFAULT_ROLES, PHASE3_PERMISSIONS, PHASE4_PERMISSIONS, PHASE5_PERMISSIONS, PHASE6_PERMISSIONS } from "../src/lib/permissions";

const url = process.env.DATABASE_URL ?? "file:./prisma/dev.db";
const db = new PrismaClient({
  adapter: url.startsWith("mysql") ? new PrismaMariaDb(url) : new PrismaBetterSqlite3({ url }),
});

function slugify(text: string) {
  return text
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/'/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

async function main() {
  // Site settings: one row. Only created if missing, so admin edits are never overwritten.
  await db.siteSetting.upsert({
    where: { id: 1 },
    update: {},
    create: {
      id: 1,
      brandName: "NEW MAHARAJA CARPETS",
      tagline: "Flooring, blinds, carpets, interiors, furniture and cleaning",
      phone: process.env.BUSINESS_PHONE || "+91 9830441961",
      email: process.env.BUSINESS_EMAIL || "maharajacarpets1986@gmail.com",
      whatsappNumber: (process.env.BUSINESS_WHATSAPP_NUMBER || "919830441961").replace(/\D/g, ""),
      addressLine: "7, Taltala Lane (G. Floor)",
      city: "Kolkata",
      pincode: "700014",
      businessHours: "",
    },
  });

  if ((await db.announcement.count()) === 0) {
    await db.announcement.createMany({
      data: [
        { message: "Request a quotation for flooring, wallpaper, curtains and blinds", linkUrl: "/request-a-quote", sortOrder: 1 },
        { message: "Book home, sofa and carpet deep cleaning online", linkUrl: "/book-a-service", sortOrder: 2 },
      ],
    });
  }

  // Product category tree
  for (const [i, top] of productCategories.entries()) {
    const parent = await db.category.upsert({
      where: { slug: top.slug },
      update: { name: top.name, description: top.description, showInNav: !!top.showInNav, sortOrder: i },
      create: { name: top.name, slug: top.slug, description: top.description, showInNav: !!top.showInNav, sortOrder: i },
    });
    for (const [j, childName] of top.children.entries()) {
      const slug = `${top.slug}-${slugify(childName)}`;
      await db.category.upsert({
        where: { slug },
        update: { name: childName, parentId: parent.id, sortOrder: j },
        create: { name: childName, slug, parentId: parent.id, sortOrder: j },
      });
    }
  }

  // Service catalogue
  for (const [i, sc] of serviceCategories.entries()) {
    const cat = await db.serviceCategory.upsert({
      where: { slug: sc.slug },
      update: { name: sc.name, division: sc.division, summary: sc.summary, sortOrder: i },
      create: { name: sc.name, slug: sc.slug, division: sc.division, summary: sc.summary, sortOrder: i },
    });
    for (const [j, serviceName] of sc.services.entries()) {
      const slug = `${sc.serviceSlugPrefix ?? sc.slug}-${slugify(serviceName)}`;
      await db.service.upsert({
        where: { slug },
        update: { name: serviceName, categoryId: cat.id, sortOrder: j, bookingMode: sc.bookingMode },
        create: { name: serviceName, slug, categoryId: cat.id, sortOrder: j, bookingMode: sc.bookingMode },
      });
    }
  }

  // Staff roles from the brief (created once; later edits in admin are kept)
  for (const r of DEFAULT_ROLES) {
    await db.role.upsert({
      where: { name: r.name },
      update: {},
      create: { name: r.name, description: r.description, permissions: r.permissions.join(",") },
    });
  }

  // Roles created before a phase get that phase's new permissions once (later admin edits are kept).
  for (const [marker, added] of [["roles-phase3", PHASE3_PERMISSIONS], ["roles-phase4", PHASE4_PERMISSIONS], ["roles-phase5", PHASE5_PERMISSIONS], ["roles-phase6", PHASE6_PERMISSIONS]] as const) {
    if (await db.sequence.findUnique({ where: { key: marker } })) continue;
    for (const r of DEFAULT_ROLES) {
      const role = await db.role.findUnique({ where: { name: r.name } });
      if (!role) continue;
      const have = new Set(role.permissions.split(",").filter(Boolean));
      for (const p of added) if ((r.permissions as string[]).includes(p)) have.add(p);
      await db.role.update({ where: { id: role.id }, data: { permissions: [...have].join(",") } });
    }
    await db.sequence.create({ data: { key: marker, value: 1 } });
  }

  // Booking time slots: starting examples only, created once. Change them in Admin > Bookings > Slots and days.
  if ((await db.bookingSlot.count()) === 0) {
    await db.bookingSlot.createMany({
      data: [
        { label: "9 am – 12 pm", startMinutes: 9 * 60, endMinutes: 12 * 60, capacity: 2, sortOrder: 1 },
        { label: "12 pm – 3 pm", startMinutes: 12 * 60, endMinutes: 15 * 60, capacity: 2, sortOrder: 2 },
        { label: "3 pm – 6 pm", startMinutes: 15 * 60, endMinutes: 18 * 60, capacity: 2, sortOrder: 3 },
      ],
    });
    console.log("Added 3 example booking slots (9–12, 12–3, 3–6, 2 bookings each). Review them in admin.");
  }

  // First Super Admin, from ADMIN_EMAIL / ADMIN_PASSWORD in .env
  const email = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD ?? "";
  if (email && password.length >= 12) {
    const existing = await db.user.findUnique({ where: { email } });
    if (!existing) {
      const superAdmin = await db.role.findUniqueOrThrow({ where: { name: "Super Admin" } });
      await db.user.create({
        data: {
          name: "Administrator",
          email,
          kind: "staff",
          passwordHash: await bcrypt.hash(password, 12),
          roles: { create: { roleId: superAdmin.id } },
        },
      });
      console.log(`Created Super Admin account for ${email}.`);
    }
  } else {
    console.log("No admin account created: set ADMIN_EMAIL and ADMIN_PASSWORD (12+ characters) in .env, then run the seed again.");
  }

  // Frequently asked questions (only if none exist yet)
  if ((await db.faq.count()) === 0) {
    await db.faq.createMany({ data: demoFaqs.map((f, i) => ({ ...f, topic: "home", sortOrder: i })) });
  }

  const [cats, services] = await Promise.all([db.category.count(), db.service.count()]);
  console.log(`Seed complete: ${cats} product categories, ${services} services.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
