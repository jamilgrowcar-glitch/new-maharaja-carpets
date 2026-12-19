"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { logActivity } from "@/lib/activity";
import { DESIGN_KEY, DESIGNS, isDesign, toDesign } from "@/lib/designs";

export type DesignState = { ok: boolean; message: string } | null;

/** One click in Admin > Website design: the whole public website takes the chosen look. */
export async function setDesignAction(_p: DesignState, fd: FormData): Promise<DesignState> {
  const staff = await requireStaff("content.edit");
  const next = fd.get("design");
  if (!isDesign(next)) return { ok: false, message: "Unknown design. Please reload this page and try again." };
  const name = (id: unknown) => DESIGNS.find((d) => d.id === toDesign(id))!.name;

  const before = await db.siteContent.findUnique({ where: { key: DESIGN_KEY } });
  if (toDesign(before?.value) === next) return { ok: true, message: `Your website already uses ${name(next)}.` };
  const saved = await db.siteContent.upsert({
    where: { key: DESIGN_KEY },
    update: { value: next, updatedById: staff.id },
    create: { key: DESIGN_KEY, value: next, updatedById: staff.id },
  });
  await logActivity(staff.id, "update", "Design", next, `Changed the website design from ${name(before?.value)} to ${name(next)}`);
  revalidatePath("/", "layout");
  return { ok: true, message: `Done. Your website now uses ${name(saved.value)}.` };
}
