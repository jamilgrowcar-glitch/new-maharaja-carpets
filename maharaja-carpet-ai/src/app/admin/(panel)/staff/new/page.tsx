import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { roleOptionsFor } from "@/lib/staff-roles";
import { StaffCreateForm } from "@/components/admin/StaffForms";

export const metadata: Metadata = { title: "Add staff" };

export default async function NewStaffPage() {
  const me = await requireStaff("users.manage");
  return (
    <div className="max-w-3xl">
      <Link href="/admin/staff" className="inline-flex items-center gap-1 text-sm text-forest hover:underline"><ArrowLeft className="size-4" aria-hidden="true" /> Staff</Link>
      <h1 className="mt-3 text-4xl">Add a staff member</h1>
      <p className="mt-1 text-stone">Give them the temporary password privately (in person or by phone, not by email). They choose their own when they first sign in.</p>
      <section className="panel mt-6 p-6"><StaffCreateForm roles={await roleOptionsFor(me)} /></section>
    </div>
  );
}
