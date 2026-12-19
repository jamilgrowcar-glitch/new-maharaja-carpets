import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { roleOptionsFor } from "@/lib/staff-roles";
import { dateTimeIN } from "@/components/orders/OrderBits";
import { StaffActiveForm, StaffEditForm, StaffPasswordForm, StaffSignOutForm } from "@/components/admin/StaffForms";
import { ActionForm } from "@/components/ai/ActionForm";
import { resetStaffMfaAction } from "@/actions/admin-staff";

export const metadata: Metadata = { title: "Staff member" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> };

export default async function StaffMemberPage({ params, searchParams }: Props) {
  const me = await requireStaff("users.manage");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const u = await db.user.findFirst({
    where: { id: Number(id) || 0, kind: "staff" },
    include: { roles: { include: { role: true } }, sessions: { where: { expiresAt: { gt: new Date() } }, orderBy: { createdAt: "desc" } }, mfa: { select: { enabledAt: true } } },
  });
  if (!u) notFound();
  const [roles, activity] = await Promise.all([
    roleOptionsFor(me),
    db.activityLog.findMany({ where: { userId: u.id }, orderBy: { createdAt: "desc" }, take: 15 }),
  ]);
  const self = u.id === me.id;
  const manageable = u.roles.every((r) => roles.find((x) => x.id === r.roleId)?.allowed);

  return (
    <div>
      <Link href="/admin/staff" className="inline-flex items-center gap-1 text-sm text-forest hover:underline"><ArrowLeft className="size-4" aria-hidden="true" /> Staff</Link>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h1 className="text-4xl">{u.name}</h1>
        {!u.isActive && <span className="rounded-pill bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-900">Disabled</span>}
        {u.mustChangePassword && u.isActive && <span className="rounded-pill bg-gold/20 px-2.5 py-0.5 text-xs font-semibold text-gold-ink">Temporary password</span>}
      </div>
      <p className="mt-1 text-stone">{u.email} · last sign-in {u.lastLoginAt ? dateTimeIN(u.lastLoginAt) : "never"}</p>
      {sp.created && (
        <p role="status" className="mt-4 rounded-md border border-forest/30 bg-forest/5 p-4 text-sm text-forest-deep">
          Account created. Share the temporary password with them privately; they will be asked to choose their own at first sign-in.
        </p>
      )}
      {!manageable && <p className="mt-4 rounded-md border border-gold/40 bg-gold/10 p-4 text-sm">This person has permissions you don&apos;t have, so you can view but not change their account.</p>}

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-6">
          <section className="panel p-6" aria-labelledby="d-title">
            <h2 id="d-title" className="text-2xl">Details and roles</h2>
            <div className="mt-4">
              {manageable ? (
                <StaffEditForm user={{ id: u.id, name: u.name, phone: u.phone }} roles={roles} selected={u.roles.map((r) => r.roleId)} />
              ) : (
                <p className="text-sm">{u.roles.map((r) => r.role.name).join(", ")}</p>
              )}
            </div>
          </section>
          <section className="panel p-6" aria-labelledby="a-title">
            <h2 id="a-title" className="text-2xl">Recent activity</h2>
            {activity.length === 0 ? (
              <p className="mt-2 text-sm text-stone">Nothing yet.</p>
            ) : (
              <ul className="mt-3 divide-y divide-ivory-deep text-sm">
                {activity.map((a) => (
                  <li key={a.id} className="grid gap-1 py-2 sm:grid-cols-[11rem_1fr]"><span className="text-stone">{dateTimeIN(a.createdAt)}</span><span>{a.summary}</span></li>
                ))}
              </ul>
            )}
            <Link href={`/admin/activity?user=${u.id}`} className="mt-3 inline-block text-sm font-semibold text-forest hover:underline">Full activity</Link>
          </section>
        </div>
        <aside className="space-y-6">
          <section className="panel p-6" aria-labelledby="s-title">
            <h2 id="s-title" className="font-sans text-base font-semibold text-forest-deep">Signed in on</h2>
            {u.sessions.length === 0 ? (
              <p className="mt-2 text-sm text-stone">No active sessions.</p>
            ) : (
              <ul className="mt-2 space-y-2 text-xs text-stone">
                {u.sessions.slice(0, 5).map((s) => <li key={s.id}>{dateTimeIN(s.createdAt)} · {s.ipAddress}<br />{s.userAgent.slice(0, 70)}</li>)}
              </ul>
            )}
            {manageable && u.sessions.length > 0 && <div className="mt-3"><StaffSignOutForm userId={u.id} /></div>}
          </section>
          {manageable && !self && (
            <>
              <section className="panel p-6" aria-labelledby="p-title">
                <h2 id="p-title" className="font-sans text-base font-semibold text-forest-deep">Password</h2>
                <p className="mt-1 text-xs text-stone">If they forgot it, set a temporary one. They are signed out and must change it at next sign-in.</p>
                <div className="mt-3"><StaffPasswordForm userId={u.id} /></div>
              </section>
              <section className="panel p-6" aria-labelledby="m-title">
                <h2 id="m-title" className="font-sans text-base font-semibold text-forest-deep">Two-step sign-in</h2>
                {u.mfa?.enabledAt ? (
                  <>
                    <p className="mt-1 text-xs text-stone">On since {dateTimeIN(u.mfa.enabledAt)}. If they lost their phone and their recovery codes, turn it off; they set it up again after signing in.</p>
                    <ActionForm action={resetStaffMfaAction} className="mt-3 space-y-3" confirm={{ reset: "Turn off two-step sign-in for this person and sign them out?" }}>
                      <input type="hidden" name="userId" value={u.id} />
                      <button type="submit" name="intent" value="reset" className="btn btn-outline btn-sm">Turn it off</button>
                    </ActionForm>
                  </>
                ) : <p className="mt-1 text-xs text-stone">Off. They can turn it on in My account.</p>}
              </section>
              <section className="panel p-6" aria-labelledby="x-title">
                <h2 id="x-title" className="font-sans text-base font-semibold text-forest-deep">Access</h2>
                <p className="mt-1 text-xs text-stone">Disable the account when someone leaves. Their history is kept.</p>
                <div className="mt-3"><StaffActiveForm userId={u.id} active={u.isActive} /></div>
              </section>
            </>
          )}
          {self && <p className="text-sm text-stone">This is you. Change your own password from <Link href="/admin/account" className="text-forest underline">My account</Link>.</p>}
        </aside>
      </div>
    </div>
  );
}
