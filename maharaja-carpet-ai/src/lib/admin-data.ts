import "server-only";
import { db } from "@/lib/db";
import { units } from "@/lib/money";

/** Categories grouped under their top-level parent, for admin dropdowns. */
export async function categoryOptions() {
  const tops = await db.category.findMany({
    where: { parentId: null },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: { id: true, name: true, children: { orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true } } },
  });
  return tops;
}

export async function productFormLookups() {
  const [categories, brands] = await Promise.all([
    categoryOptions(),
    db.brand.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  return { categories, brands, units: Object.keys(units) };
}
