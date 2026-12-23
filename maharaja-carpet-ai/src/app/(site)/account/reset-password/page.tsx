import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/account/AuthCard";
import { ResetPasswordForm } from "@/components/account/AuthForms";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false }, referrer: "no-referrer" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const token = (await searchParams).token ?? "";
  return (
    <AuthCard title="Choose a new password" footer={<Link href="/account/forgot-password" className="font-semibold text-forest hover:underline underline-offset-4">Ask for a new link</Link>}>
      {token ? <ResetPasswordForm token={token} /> : <p className="text-stone">This link is incomplete. Please use the full link from the email.</p>}
    </AuthCard>
  );
}
