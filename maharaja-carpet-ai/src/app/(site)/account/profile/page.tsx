import type { Metadata } from "next";
import { AccountShell } from "@/components/account/AccountShell";
import { PasswordForm, ProfileForm } from "@/components/account/ProfileForms";
import { requireCustomer } from "@/lib/customer-auth";

export const metadata: Metadata = { title: "Profile and password", robots: { index: false } };

export default async function ProfilePage() {
  const me = await requireCustomer("/account/profile");
  return (
    <AccountShell title="Profile and password" current="/account/profile">
      <div className="grid gap-6 xl:grid-cols-2">
        <section className="panel p-6" aria-labelledby="details-title">
          <h2 id="details-title" className="text-2xl">Your details</h2>
          <p className="mb-4 mt-1 text-sm text-stone">Email: {me.email}</p>
          <ProfileForm name={me.name} phone={me.phone} />
        </section>
        <section className="panel p-6" aria-labelledby="pw-title">
          <h2 id="pw-title" className="mb-4 text-2xl">Change password</h2>
          <PasswordForm />
        </section>
      </div>
    </AccountShell>
  );
}
