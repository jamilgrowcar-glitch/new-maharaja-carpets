import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { ChangePasswordForm, OwnProfileForm } from "@/components/admin/StaffForms";
import { dateTimeIN } from "@/components/orders/OrderBits";

export const metadata: Metadata = { title: "My account" };

type Props = { searchParams: Promise<{ change?: string }> };

export default async function MyAccountPage({ searchParams }: Props) {
  const me = await requireStaff(undefined, { allowPasswordChange: true });
  const { change } = await searchParams;
  const [u, logins] = await Promise.all([
    db.user.findUniqueOrThrow({ where: { id: me.id }, select: { name: true, email: true, phone: true } }),
    db.loginAttempt.findMany({ where: { email: me.email }, orderBy: { createdAt: "desc" }, take: 8 }),
  ]);
  return (
    <div className="max-w-3xl">
      <h1 className="text-4xl">My account</h1>
      <p className="mt-1 text-stone">{u.email} · {me.roles.join(", ")}</p>
      {(change || me.mustChangePassword) && (
        <p role="alert" className="mt-4 rounded-md border border-gold/50 bg-gold/10 p-4 text-sm">
          <strong>Please choose your own password.</strong> You signed in with a temporary password; the rest of the dashboard opens once you change it.
        </p>
      )}
      <section className="panel mt-6 p-6" aria-labelledby="pw-title">
        <h2 id="pw-title" className="text-2xl">Change password</h2>
        <p className="mt-1 text-sm text-stone">Changing it signs you out on every other device.</p>
        <div className="mt-4"><ChangePasswordForm /></div>
      </section>
      {!me.mustChangePassword && (
        <section className="panel mt-6 p-6" aria-labelledby="pr-title">
          <h2 id="pr-title" className="text-2xl">Your details</h2>
          <div className="mt-4"><OwnProfileForm name={u.name} phone={u.phone} /></div>
        </section>
      )}
      <section className="panel mt-6 p-6" aria-labelledby="lg-title">
        <h2 id="lg-title" className="text-2xl">Recent sign-in attempts</h2>
        <p className="mt-1 text-sm text-stone">If you see a failed attempt you don&apos;t recognise, change your password.</p>
        <ul className="mt-3 divide-y divide-ivory-deep text-sm">
          {logins.map((l) => (
            <li key={l.id} className="flex justify-between gap-4 py-2">
              <span>{dateTimeIN(l.createdAt)} · {l.ipAddress}</span>
              <span className={l.succeeded ? "text-forest" : "text-red-800"}>{l.succeeded ? "Signed in" : "Wrong password"}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
