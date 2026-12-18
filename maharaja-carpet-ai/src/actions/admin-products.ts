"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { lowestPrice, rupeesToPaise, units } from "@/lib/money";
import { slugify, SLUG_PATTERN } from "@/lib/slug";
import { deleteUploadedFile, saveProductImage, UploadError } from "@/lib/uploads";
import { Prisma } from "@/generated/prisma/client";

export type ProductFormState = { message: string; fieldErrors?: Record<string, string> } | null;

const MAX_NEW_IMAGES = 5;

const money = z
  .string()
  .trim()
  .transform((v, ctx) => {
    if (v === "") return null;
    const p = rupeesToPaise(v);
    if (p == null) {
      ctx.addIssue({ code: "custom", message: "Enter an amount in rupees, e.g. 1299 or 1299.50" });
      return z.NEVER;
    }
    return p;
  });

const text = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters`);
const checkbox = z.preprocess((v) => v === "on" || v === "1" || v === true, z.boolean());

const productSchema = z
  .object({
    name: text(160).min(2, "Enter a product name"),
    slug: text(120),
    sku: text(60).min(1, "Enter a SKU (your stock code)").regex(/^[A-Za-z0-9._-]+$/, "Use letters, numbers, dots, dashes or underscores only"),
    categoryId: z.coerce.number().int().positive("Choose a category"),
    brandId: z.union([z.literal(""), z.coerce.number().int().positive()]),
    shortDescription: text(300),
    description: text(10000),
    material: text(80),
    colour: text(60),
    dimensions: text(120),
    size: text(80),
    thickness: text(40),
    warranty: text(500),
    deliveryInfo: text(500),
    hsnCode: text(12).regex(/^\d*$/, "HSN codes contain digits only"),
    installationAvailable: checkbox,
    priceType: z.enum(["fixed", "quote"]),
    unit: z.string().refine((u) => u in units, "Choose a unit"),
    price: money,
    salePrice: money,
    gstRate: z.coerce.number().int().min(0).max(40),
    priceIncludesTax: checkbox,
    stock: z.coerce.number().int().min(0, "Stock cannot be negative").max(10_000_000),
    lowStockThreshold: z.coerce.number().int().min(0).max(1_000_000),
    isPublished: checkbox,
    isFeatured: checkbox,
    sortOrder: z.coerce.number().int().min(-100000).max(100000),
    seoTitle: text(70),
    seoDescription: text(170),
  })
  .superRefine((d, ctx) => {
    if (d.priceType === "fixed" && d.price == null) ctx.addIssue({ code: "custom", path: ["price"], message: "Enter a price, or choose “Price on request”" });
    if (d.price != null && d.salePrice != null && d.salePrice >= d.price) ctx.addIssue({ code: "custom", path: ["salePrice"], message: "Sale price must be lower than the regular price" });
    if (d.slug && !SLUG_PATTERN.test(d.slug)) ctx.addIssue({ code: "custom", path: ["slug"], message: "Use lowercase letters, numbers and single dashes" });
  });

const variantSchema = z.object({
  id: z.number().int().positive().optional(),
  name: z.string().trim().min(1, "Each option needs a name").max(120),
  sku: z.string().trim().min(1, "Each option needs a SKU").max(60).regex(/^[A-Za-z0-9._-]+$/, "Option SKUs: letters, numbers, dots, dashes, underscores"),
  colour: z.string().trim().max(60).default(""),
  size: z.string().trim().max(80).default(""),
  price: z.string().default(""),
  salePrice: z.string().default(""),
  stock: z.coerce.number().int().min(0).max(10_000_000),
  loadedStock: z.number().int().optional(),
  isActive: z.boolean().default(true),
});

const specSchema = z.object({ label: z.string().trim().min(1).max(80), value: z.string().trim().min(1).max(300) });
const imageMetaSchema = z.object({ id: z.number().int().positive(), alt: z.string().trim().max(200), sortOrder: z.number().int(), remove: z.boolean() });

function parseJson<T>(raw: FormDataEntryValue | null, schema: z.ZodType<T>): T[] | string {
  try {
    const data = JSON.parse(String(raw ?? "[]"));
    const r = z.array(schema).safeParse(data);
    return r.success ? r.data : r.error.issues[0]?.message ?? "Invalid data";
  } catch {
    return "Invalid data";
  }
}

/** Create or update a product, including options, specifications and photos. */
export async function saveProductAction(_prev: ProductFormState, formData: FormData): Promise<ProductFormState> {
  const staff = await requireStaff("products.edit");
  const idRaw = formData.get("id");
  const id = idRaw ? Number(idRaw) : null;

  const fields = Object.fromEntries([...formData.entries()].filter(([, v]) => typeof v === "string"));
  const parsed = productSchema.safeParse(fields);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return { message: "Please correct the highlighted fields.", fieldErrors };
  }
  const d = parsed.data;

  const variants = parseJson(formData.get("variantsJson"), variantSchema);
  if (typeof variants === "string") return { message: `Options: ${variants}` };
  const specs = parseJson(formData.get("specsJson"), specSchema);
  if (typeof specs === "string") return { message: "Each specification needs a label and a value." };
  const imageMeta = parseJson(formData.get("imagesJson"), imageMetaSchema);
  if (typeof imageMeta === "string") return { message: "Photo details could not be read. Reload the page and try again." };

  // Variant prices: rupees -> paise, with the same rules as the product
  const variantRows: (z.infer<typeof variantSchema> & { pricePaise: number | null; salePricePaise: number | null })[] = [];
  const skus = new Set([d.sku.toUpperCase()]);
  for (const v of variants) {
    const price = v.price.trim() === "" ? null : rupeesToPaise(v.price);
    const sale = v.salePrice.trim() === "" ? null : rupeesToPaise(v.salePrice);
    if ((v.price.trim() !== "" && price == null) || (v.salePrice.trim() !== "" && sale == null)) return { message: `Option “${v.name}”: enter prices in rupees.` };
    if (price != null && sale != null && sale >= price) return { message: `Option “${v.name}”: sale price must be lower than its price.` };
    if (skus.has(v.sku.toUpperCase())) return { message: `The SKU “${v.sku}” is used more than once.` };
    skus.add(v.sku.toUpperCase());
    variantRows.push({ ...v, pricePaise: price, salePricePaise: sale });
  }

  const files = formData.getAll("newImages").filter((f): f is File => f instanceof File && f.size > 0);
  const newAlts = (() => {
    try {
      const a = JSON.parse(String(formData.get("newImagesAlt") ?? "[]"));
      return Array.isArray(a) ? a.map((s) => String(s ?? "").trim().slice(0, 200)) : [];
    } catch {
      return [];
    }
  })();
  // Replacement photos arrive as "replace-<photo id>"; only for photos of this product that are kept.
  const keptIds = new Set(imageMeta.filter((m) => !m.remove).map((m) => m.id));
  const replacements: { imageId: number; file: File }[] = [];
  for (const [key, value] of formData.entries()) {
    const m = /^replace-(\d+)$/.exec(key);
    if (m && value instanceof File && value.size > 0 && keptIds.has(Number(m[1]))) replacements.push({ imageId: Number(m[1]), file: value });
  }
  if (files.length + replacements.length > MAX_NEW_IMAGES) return { message: `Upload up to ${MAX_NEW_IMAGES} new or replacement photos per save.` };

  const slug = d.slug || slugify(d.name);
  const clash = await db.product.findFirst({ where: { slug, NOT: id ? { id } : undefined }, select: { id: true } });
  if (clash) return { message: "Another product already uses this web address.", fieldErrors: { slug: "Choose a different web address (slug)" } };

  // Save new photos first, so a bad file stops the save before anything changes.
  const uploaded: string[] = [];
  const replacedUrl = new Map<number, string>();
  try {
    for (const f of files) uploaded.push(await saveProductImage(f));
    for (const r of replacements) {
      const url = await saveProductImage(r.file);
      replacedUrl.set(r.imageId, url);
    }
  } catch (e) {
    await Promise.all([...replacedUrl.values()].map(deleteUploadedFile));
    await Promise.all(uploaded.map(deleteUploadedFile));
    if (e instanceof UploadError) return { message: e.message, fieldErrors: { newImages: e.message } };
    throw e;
  }

  const base = {
    name: d.name,
    slug,
    sku: d.sku,
    categoryId: d.categoryId,
    brandId: d.brandId === "" ? null : d.brandId,
    shortDescription: d.shortDescription,
    description: d.description,
    material: d.material,
    colour: d.colour,
    dimensions: d.dimensions,
    size: d.size,
    thickness: d.thickness,
    warranty: d.warranty,
    deliveryInfo: d.deliveryInfo,
    hsnCode: d.hsnCode,
    installationAvailable: d.installationAvailable,
    priceType: d.priceType,
    unit: d.unit,
    pricePaise: d.price,
    salePricePaise: d.salePrice,
    gstRate: d.gstRate,
    priceIncludesTax: d.priceIncludesTax,
    // With options, total stock is the sum of the options' stock.
    stock: variantRows.length ? variantRows.filter((v) => v.isActive).reduce((s, v) => s + v.stock, 0) : d.stock,
    lowStockThreshold: d.lowStockThreshold,
    isPublished: d.isPublished,
    isFeatured: d.isFeatured,
    sortOrder: d.sortOrder,
    seoTitle: d.seoTitle || null,
    seoDescription: d.seoDescription || null,
    displayPricePaise: lowestPrice({ pricePaise: d.price, salePricePaise: d.salePrice, priceType: d.priceType }, variantRows),
  };

  let savedId: number;
  const removedUrls: string[] = [];
  try {
    savedId = await db.$transaction(async (tx) => {
      // Stock: only the change typed in the form is applied, so orders placed while the form
      // was open (which take stock off) are not overwritten. Each change is recorded.
      const movements: { variantId: number | null; change: number; stockAfter: number; note: string }[] = [];
      const old = id ? await tx.product.findUnique({ where: { id }, select: { stock: true, variants: { select: { id: true, stock: true } } } }) : null;
      let productStock = d.stock;
      if (!variantRows.length && old && old.variants.length === 0) {
        const loaded = Number(formData.get("stockLoaded"));
        const delta = Number.isFinite(loaded) ? d.stock - loaded : d.stock - old.stock;
        productStock = Math.max(0, old.stock + delta);
        if (productStock !== old.stock) movements.push({ variantId: null, change: productStock - old.stock, stockAfter: productStock, note: "Changed in the product form" });
      } else if (!variantRows.length && d.stock > 0) {
        movements.push({ variantId: null, change: d.stock, stockAfter: d.stock, note: "Starting stock" });
      }
      const product = id
        ? await tx.product.update({ where: { id }, data: { ...base, stock: productStock } })
        : await tx.product.create({ data: { ...base, stock: productStock } });

      // Options: update kept ones, add new ones, delete removed ones
      const keepIds = variantRows.filter((v) => v.id).map((v) => v.id!);
      await tx.productVariant.deleteMany({ where: { productId: product.id, id: { notIn: keepIds } } });
      for (const [i, v] of variantRows.entries()) {
        const data = { name: v.name, sku: v.sku, colour: v.colour, size: v.size, pricePaise: v.pricePaise, salePricePaise: v.salePricePaise, isActive: v.isActive, sortOrder: i };
        if (v.id) {
          const current = old?.variants.find((x) => x.id === v.id)?.stock ?? v.stock;
          const delta = v.loadedStock != null ? v.stock - v.loadedStock : v.stock - current;
          const stock = Math.max(0, current + delta);
          await tx.productVariant.update({ where: { id: v.id, productId: product.id }, data: { ...data, stock } });
          if (stock !== current) movements.push({ variantId: v.id, change: stock - current, stockAfter: stock, note: "Changed in the product form" });
        } else {
          const created = await tx.productVariant.create({ data: { ...data, stock: v.stock, productId: product.id } });
          if (v.stock > 0) movements.push({ variantId: created.id, change: v.stock, stockAfter: v.stock, note: "Starting stock" });
        }
      }
      if (variantRows.length) {
        const vs = await tx.productVariant.findMany({ where: { productId: product.id, isActive: true }, select: { stock: true } });
        await tx.product.update({ where: { id: product.id }, data: { stock: vs.reduce((s, x) => s + x.stock, 0) } });
      }
      if (movements.length) {
        await tx.stockMovement.createMany({ data: movements.map((m) => ({ ...m, productId: product.id, reason: "product_edit", userId: staff.id })) });
      }

      // Specifications: replace the list
      await tx.productSpec.deleteMany({ where: { productId: product.id } });
      if (specs.length) await tx.productSpec.createMany({ data: specs.map((s, i) => ({ ...s, productId: product.id, sortOrder: i })) });

      // Photos: update description and order, swap replaced files, remove marked ones, add uploads at the end
      for (const m of imageMeta) {
        const img = await tx.productImage.findFirst({ where: { id: m.id, productId: product.id } });
        if (!img) continue;
        if (m.remove) {
          await tx.productImage.delete({ where: { id: img.id } });
          removedUrls.push(img.url);
        } else {
          const newUrl = replacedUrl.get(img.id);
          await tx.productImage.update({ where: { id: img.id }, data: { alt: m.alt, sortOrder: m.sortOrder, ...(newUrl ? { url: newUrl } : {}) } });
          if (newUrl) removedUrls.push(img.url);
        }
      }
      const maxOrder = imageMeta.filter((m) => !m.remove).reduce((mx, m) => Math.max(mx, m.sortOrder), -1);
      if (uploaded.length) {
        await tx.productImage.createMany({
          data: uploaded.map((url, i) => ({ productId: product.id, url, alt: newAlts[i] || d.name, sortOrder: maxOrder + 1 + i })),
        });
      }
      return product.id;
    });
  } catch (e) {
    await Promise.all([...uploaded, ...replacedUrl.values()].map(deleteUploadedFile));
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      return { message: "That SKU or web address is already used by another product or option.", fieldErrors: { sku: "Check this SKU and the option SKUs are unique" } };
    }
    throw e;
  }

  await Promise.all(removedUrls.map(deleteUploadedFile));
  await logActivity(staff.id, id ? "update" : "create", "Product", savedId, `${id ? "Updated" : "Created"} product “${d.name}” (${d.sku})`);
  revalidatePath("/", "layout");
  redirect(`/admin/products/${savedId}?saved=${Date.now()}`);
}

export async function deleteProductAction(formData: FormData) {
  const staff = await requireStaff("products.delete");
  const id = Number(formData.get("id"));
  const product = await db.product.findUnique({ where: { id }, include: { images: true } });
  if (!product) redirect("/admin/products");
  await db.product.delete({ where: { id } });
  await Promise.all(product.images.map((i) => deleteUploadedFile(i.url)));
  await logActivity(staff.id, "delete", "Product", id, `Deleted product “${product.name}” (${product.sku})`);
  revalidatePath("/", "layout");
  redirect("/admin/products?deleted=1");
}

/** Deletes every product marked as demo, and demo brands that are no longer used. */
export async function removeDemoProductsAction() {
  const staff = await requireStaff("products.delete");
  const demo = await db.product.findMany({ where: { isDemo: true }, include: { images: true } });
  await db.product.deleteMany({ where: { isDemo: true } });
  await Promise.all(demo.flatMap((p) => p.images.map((i) => deleteUploadedFile(i.url))));
  await db.brand.deleteMany({ where: { slug: { startsWith: "demo-brand-" }, products: { none: {} } } });
  await logActivity(staff.id, "delete", "Product", "demo", `Removed ${demo.length} demo products`);
  revalidatePath("/", "layout");
  redirect(`/admin/products?removedDemo=${demo.length}`);
}

/** Quick publish / unpublish from the product list. */
export async function togglePublishAction(formData: FormData) {
  const staff = await requireStaff("products.edit");
  const id = Number(formData.get("id"));
  const p = await db.product.findUnique({ where: { id }, select: { isPublished: true, name: true } });
  if (!p) return;
  await db.product.update({ where: { id }, data: { isPublished: !p.isPublished } });
  await logActivity(staff.id, "update", "Product", id, `${p.isPublished ? "Unpublished" : "Published"} “${p.name}”`);
  revalidatePath("/", "layout");
}
