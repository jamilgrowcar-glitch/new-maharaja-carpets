import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/account/AuthCard";
import { RegisterForm } from "@/components/account/AuthForms";
import { getCurrentCustomer, safeNext } from "@/lib/customer-auth";

export const metadata: Metadata = { title: "Create an account", robots: { index: false } };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  if (await getCurrentCustomer()) redirect(next);
  return (
    <AuthCard
      title="Create an account"
      intro="Save addresses, keep a wishlist, and see all your orders and invoices in one place."
      footer={<>Already have an account? <Link href={`/account/login?next=${encodeURIComponent(next)}`} className="font-semibold text-forest hover:underline underline-offset-4">Sign in</Link></>}
    >
      <RegisterForm next={next} />
      <p className="mt-4 text-xs text-stone">
        We use your details to process orders and contact you about them. See our <Link href="/policies/privacy" className="underline underline-offset-2">Privacy Policy</Link>.
      </p>
    </AuthCard>
  );
}
