import type { Metadata } from "next";
import Link from "next/link";
import { Plus, ShieldCheck } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { dateTimeIN } from "@/components/orders/OrderBits";
import { stackLabels } from "@/lib/stack-table";

export const metadata: Metadata = { title: "Staff" };

export default async function StaffPage() {
  await requireStaff("users.manage");
  const staff = await db.user.findMany({
    where: { kind: "staff" },
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
    select: { id: true, name: true, email: true, isActive: true, lastLoginAt: true, mustChangePassword: true, roles: { select: { role: { select: { name: true } } } } },
  });

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl">Staff</h1>
          <p className="mt-1 text-stone">Who can sign in to this dashboard, and what each person can do.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/staff/roles" className="btn btn-outline btn-sm"><ShieldCheck className="size-4" aria-hidden="true" /> Roles and permissions</Link>
          <Link href="/admin/staff/new" className="btn btn-primary btn-sm"><Plus className="size-4" aria-hidden="true" /> Add staff</Link>
        </div>
      </div>
      <div className="panel mt-6 stack-wrap overflow-x-auto">
        <table className="stack-table w-full text-left text-sm" style={stackLabels("", "Roles", "Last sign-in", "Status")}>
          <thead className="border-b border-ivory-deep text-xs uppercase tracking-wide text-stone">
            <tr>
              <th scope="col" className="px-4 py-3">Name</th>
              <th scope="col" className="px-4 py-3">Roles</th>
              <th scope="col" className="px-4 py-3">Last sign-in</th>
              <th scope="col" className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ivory-deep">
            {staff.map((s) => (
              <tr key={s.id} className={s.isActive ? "" : "text-stone"}>
                <td className="px-4 py-3">
                  <Link href={`/admin/staff/${s.id}`} className="font-semibold text-forest underline-offset-4 hover:underline">{s.name}</Link>
                  <span className="block text-xs text-stone">{s.email}</span>
                </td>
                <td className="px-4 py-3">{s.roles.map((r) => r.role.name).join(", ") || "No role"}</td>
                <td className="px-4 py-3 text-stone">{s.lastLoginAt ? dateTimeIN(s.lastLoginAt) : "Never"}</td>
                <td className="px-4 py-3">
                  {s.isActive ? (s.mustChangePassword ? <span className="text-gold-ink">Temporary password</span> : "Active") : <span className="text-red-800">Disabled</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
