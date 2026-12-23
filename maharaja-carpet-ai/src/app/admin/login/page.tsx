import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentStaff } from "@/lib/auth";
import { getSiteSettings } from "@/lib/settings";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Staff sign in", robots: { index: false, follow: false } };

export default async function AdminLoginPage() {
  if (await getCurrentStaff()) redirect("/admin");
  const s = await getSiteSettings();
  return (
    <main className="grid min-h-dvh place-items-center bg-forest-deep px-5 py-12">
      <div className="w-full max-w-sm rounded-lg bg-ivory p-8 shadow-2xl">
        <p className="font-display text-3xl font-semibold text-forest-deep">{s.brandName}</p>
        <h1 className="mt-1 font-sans text-base font-semibold text-stone">Staff sign in</h1>
        <LoginForm />
      </div>
    </main>
  );
}
