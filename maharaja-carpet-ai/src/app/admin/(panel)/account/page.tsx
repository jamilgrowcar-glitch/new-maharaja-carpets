import type { Metadata } from "next";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { ChangePasswordForm, OwnProfileForm } from "@/components/admin/StaffForms";
import { dateTimeIN } from "@/components/orders/OrderBits";
import QRCode from "qrcode";
import { getSiteSettings } from "@/lib/settings";
import { otpauthUri } from "@/lib/totp";
import { startMfaSetupAction } from "@/actions/mfa";
import { ConfirmTwoStep, DisableTwoStep, NewRecoveryCodes } from "@/components/admin/TwoStep";

export const metadata: Metadata = { title: "My account" };

type Props = { searchParams: Promise<{ change?: string }> };

export default async function MyAccountPage({ searchParams }: Props) {
  const me = await requireStaff(undefined, { allowPasswordChange: true });
  const { change } = await searchParams;
  const [u, logins, mfa, settings] = await Promise.all([
    db.user.findUniqueOrThrow({ where: { id: me.id }, select: { name: true, email: true, phone: true } }),
    db.loginAttempt.findMany({ where: { email: me.email }, orderBy: { createdAt: "desc" }, take: 8 }),
    db.staffMfa.findUnique({ where: { userId: me.id } }),
    getSiteSettings(),
  ]);
  const settingUp = mfa && !mfa.enabledAt;
  const qr = settingUp ? await QRCode.toString(otpauthUri(mfa.secret, u.email, settings.brandName), { type: "svg", margin: 1, errorCorrectionLevel: "M" }) : "";
  const codesLeft = mfa?.recoveryCodes.split(",").filter(Boolean).length ?? 0;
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
      {!me.mustChangePassword && (
        <section className="panel mt-6 p-6" aria-labelledby="mfa-title">
          <h2 id="mfa-title" className="text-2xl">Two-step sign-in</h2>
          {mfa?.enabledAt ? (
            <>
              <p className="mt-1 text-sm"><span className="font-semibold text-ok">On</span> since {dateTimeIN(mfa.enabledAt)}. Signing in needs your password and a code from your phone. {codesLeft} recovery code(s) left.</p>
              <div className="mt-4 space-y-5">
                <NewRecoveryCodes />
                <details>
                  <summary className="cursor-pointer text-sm font-semibold text-forest">Turn off two-step sign-in</summary>
                  <div className="mt-3"><DisableTwoStep /></div>
                </details>
              </div>
            </>
          ) : settingUp ? (
            <div className="mt-2 space-y-4 text-sm">
              <ol className="list-decimal space-y-1 pl-5">
                <li>Open an authenticator app on your phone (Google Authenticator, Microsoft Authenticator or similar).</li>
                <li>Add an account and scan this picture.</li>
                <li>Type the six digits the app shows, then press Turn on.</li>
              </ol>
              <div className="w-48 rounded-md border border-ivory-deep bg-white p-2" role="img" aria-label="QR code for your authenticator app" dangerouslySetInnerHTML={{ __html: qr }} />
              <p>Can&apos;t scan? Type this key in the app: <span className="break-all font-mono">{mfa.secret.replace(/(.{4})/g, "$1 ").trim()}</span></p>
              <ConfirmTwoStep />
            </div>
          ) : (
            <>
              <p className="mt-1 text-sm text-stone">Off. Turn it on so a stolen password alone can&apos;t open the dashboard{me.roles.includes("Super Admin") ? ". Strongly advised for the owner, who approves prices, discounts and payments" : ""}.</p>
              <form action={startMfaSetupAction} className="mt-4"><button type="submit" className="btn btn-primary btn-sm">Set up two-step sign-in</button></form>
            </>
          )}
        </section>
      )}
      <section className="panel mt-6 p-6" aria-labelledby="lg-title">
        <h2 id="lg-title" className="text-2xl">Recent sign-in attempts</h2>
        <p className="mt-1 text-sm text-stone">If you see a failed attempt you don&apos;t recognise, change your password.</p>
        <ul className="mt-3 divide-y divide-ivory-deep text-sm">
          {logins.map((l) => (
            <li key={l.id} className="flex justify-between gap-4 py-2">
              <span>{dateTimeIN(l.createdAt)} · {l.ipAddress}</span>
              <span className={l.succeeded ? "text-forest" : "text-red-800"}>{l.succeeded ? "Signed in" : "Wrong password or code"}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
