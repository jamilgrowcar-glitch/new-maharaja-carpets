import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { sessionFromCookie } from "@/lib/auth";

/**
 * Customer accounts for the shop. They use the same secure sessions as staff
 * but a separate cookie, so a staff member can also shop with a customer account.
 */

export const CUSTOMER_COOKIE = "customer_session";
export const CUSTOMER_SESSION_DAYS = 30;

export type Customer = { id: number; name: string; email: string; phone: string };

export const getCurrentCustomer = cache(async (): Promise<Customer | null> => {
  const session = await sessionFromCookie(CUSTOMER_COOKIE);
  if (!session || session.user.kind !== "customer") return null;
  const u = session.user;
  return { id: u.id, name: u.name, email: u.email, phone: u.phone };
});

/** Use on account pages: sends visitors who are not signed in to the sign-in page. */
export async function requireCustomer(next: string): Promise<Customer> {
  const c = await getCurrentCustomer();
  if (!c) redirect(`/account/login?next=${encodeURIComponent(next)}`);
  return c;
}

/** Only allow redirects to pages on this site (never to another website). */
export function safeNext(next: unknown, fallback = "/account") {
  const s = typeof next === "string" ? next : "";
  return s.startsWith("/") && !s.startsWith("//") && !s.startsWith("/\\") && !s.startsWith("/admin") ? s : fallback;
}
