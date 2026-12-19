import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthCard } from "@/components/account/AuthCard";
import { LoginForm } from "@/components/account/AuthForms";
import { getCurrentCustomer, safeNext } from "@/lib/customer-auth";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

type Props = { searchParams: Promise<{ next?: string; reason?: string }> };

export default async function LoginPage({ searchParams }: Props) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  if (await getCurrentCustomer()) redirect(next);
  const intro =
    sp.reason === "wishlist" ? "Sign in to save products to your wishlist." : sp.next === "/checkout" ? "Sign in to use your saved addresses, or continue as a guest." : "Track your orders and download invoices.";
  return (
    <AuthCard
      title="Sign in"
      intro={intro}
      footer={
        <>
          New here? <Link href={`/account/register?next=${encodeURIComponent(next)}`} className="font-semibold text-forest hover:underline underline-offset-4">Create an account</Link>
          {sp.next === "/checkout" && (
            <p className="mt-2"><Link href="/checkout?guest=1" className="font-semibold text-forest hover:underline underline-offset-4">Continue as a guest</Link></p>
          )}
        </>
      }
    >
      <LoginForm next={next} />
    </AuthCard>
  );
}
