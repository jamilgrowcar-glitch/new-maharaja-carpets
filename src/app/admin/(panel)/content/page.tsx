import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth";

export default async function ContentIndex() {
  await requireStaff("content.edit");
  redirect("/admin/content/home");
}