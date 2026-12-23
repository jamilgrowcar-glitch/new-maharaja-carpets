import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/account/AuthCard";
import { ForgotPasswordForm } from "@/components/account/AuthForms";

export const metadata: Metadata = { title: "Forgot password", robots: { index: false } };

export default function ForgotPasswordPage() {
  return (
    <AuthCard
      title="Forgot password"
      intro="Enter the email you registered with and we will send you a link to choose a new password."
      footer={<Link href="/account/login" className="font-semibold text-forest hover:underline underline-offset-4">Back to sign in</Link>}
    >
      <ForgotPasswordForm />
    </AuthCard>
  );
}
