"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { addItem, applyCoupon, CartError, removeCoupon, removeItem, setItemQuantity, WrongCodeError } from "@/lib/cart";
import { noteWrongCode, tooManyWrongCodes } from "@/lib/coupons";
import { requestMeta } from "@/lib/auth";

export type CartActionState = { ok: boolean; message: string } | null;

const addSchema = z.object({
  productId: z.coerce.number().int().positive(),
  variantId: z.union([z.literal(""), z.coerce.number().int().positive()]).optional(),
  quantity: z.coerce.number().int().min(1).max(9999),
  intent: z.enum(["add", "buy"]).default("add"),
});

/** "Add to Cart" and "Buy Now" on the product page. */
export async function addToCartAction(_prev: CartActionState, formData: FormData): Promise<CartActionState> {
  const parsed = addSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Please choose a valid quantity." };
  const { productId, variantId, quantity, intent } = parsed.data;
  try {
    const r = await addItem(productId, typeof variantId === "number" ? variantId : null, quantity);
    revalidatePath("/", "layout");
    if (intent === "buy") redirect("/cart");
    return { ok: true, message: `Added to cart. You now have ${r.quantity} in your cart.` };
  } catch (e) {
    if (e instanceof CartError) return { ok: false, message: e.message };
    throw e;
  }
}

const qtySchema = z.object({ itemId: z.coerce.number().int().positive(), quantity: z.coerce.number().int().min(0).max(9999) });

export async function updateQuantityAction(_prev: CartActionState, formData: FormData): Promise<CartActionState> {
  const parsed = qtySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, message: "Please enter a valid quantity." };
  try {
    await setItemQuantity(parsed.data.itemId, parsed.data.quantity);
    revalidatePath("/", "layout");
    return { ok: true, message: "Cart updated." };
  } catch (e) {
    if (e instanceof CartError) return { ok: false, message: e.message };
    throw e;
  }
}

export async function removeItemAction(formData: FormData) {
  const id = Number(formData.get("itemId"));
  if (Number.isInteger(id) && id > 0) await removeItem(id);
  revalidatePath("/", "layout");
}

/** "Apply" next to the coupon box, and "Use this code" on a campaign page. */
export async function applyCouponAction(_prev: CartActionState, formData: FormData): Promise<CartActionState> {
  const { ip } = await requestMeta();
  if (await tooManyWrongCodes(ip)) return { ok: false, message: "Too many codes tried. Please wait 15 minutes and try again." };
  try {
    const r = await applyCoupon(String(formData.get("code") ?? "").slice(0, 60));
    revalidatePath("/", "layout");
    return { ok: true, message: r.message };
  } catch (e) {
    if (e instanceof WrongCodeError) await noteWrongCode(ip);
    if (e instanceof CartError) return { ok: false, message: e.message };
    throw e;
  }
}

export async function removeCouponAction() {
  await removeCoupon();
  revalidatePath("/", "layout");
}
