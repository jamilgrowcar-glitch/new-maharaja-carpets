import type { Metadata } from "next";
import Link from "next/link";
import { LogOut } from "lucide-react";
import { requireStaff, can } from "@/lib/auth";
import { getSiteSettings } from "@/lib/settings";
import { logoutAction } from "@/actions/admin-auth";
import { AdminMenuButton, AdminSidebarNav } from "@/components/admin/AdminNav";
import type { Permission } from "@/lib/permissions";

export const metadata: Metadata = { title: { default: "Admin", template: "%s | Admin" }, robots: { index: false, follow: false } };

type NavItem = { href: string; label: string; permission: Permission | Permission[]; pages?: { href: string; label: string; permission: Permission }[] };

const nav: NavItem[] = [
  { href: "/admin", label: "Dashboard", permission: "dashboard.view" },
  { href: "/admin/orders", label: "Orders", permission: "orders.view" },
  { href: "/admin/bookings", label: "Bookings", permission: ["bookings.view", "bookings.assigned"] },
  {
    href: "/admin/quotation", label: "Quotation Management", permission: "quotations.view",
    pages: [
      { href: "/admin/quotation", label: "Quotation Dashboard", permission: "quotations.view" },
      { href: "/admin/quotation/new", label: "Create New Quotation", permission: "quotations.edit" },
      { href: "/admin/quotation/history", label: "Quotation History", permission: "quotations.view" },
      { href: "/admin/quotation/products", label: "Product & Services Master", permission: "quotations.master" },
      { href: "/admin/quotation/customers", label: "Customer Database", permission: "quotations.view" },
      { href: "/admin/quotation/templates", label: "Quotation Templates", permission: "quotations.view" },
      { href: "/admin/quotation/settings", label: "Company Quotation Settings", permission: "quotations.settings" },
      { href: "/admin/quotation/reports", label: "Reports & Analytics", permission: "quotations.view" },
    ],
  },
  { href: "/admin/quotes", label: "Website quote requests", permission: "quotes.view" },
  { href: "/admin/payments", label: "Payments", permission: "payments.view" },
  { href: "/admin/customers", label: "Customers", permission: "customers.view" },
  { href: "/admin/products", label: "Products", permission: "products.view" },
  { href: "/admin/inventory", label: "Inventory", permission: "products.view" },
  { href: "/admin/categories", label: "Categories", permission: "categories.edit" },
  { href: "/admin/brands", label: "Brands", permission: "brands.edit" },
  { href: "/admin/coupons", label: "Coupons", permission: "coupons.edit" },
  { href: "/admin/campaigns", label: "Campaigns", permission: "campaigns.edit" },
  { href: "/admin/services", label: "Services", permission: "services.edit" },
  { href: "/admin/design", label: "Website design", permission: "content.edit" },
  { href: "/admin/content", label: "Website content", permission: "content.edit" },
  { href: "/admin/seo", label: "SEO", permission: "seo.edit" },
  { href: "/admin/reports", label: "Reports", permission: "reports.view" },
  { href: "/admin/staff", label: "Staff and roles", permission: "users.manage" },
  { href: "/admin/settings", label: "Settings", permission: "dashboard.view" },
  { href: "/admin/activity", label: "Activity log", permission: "activity.view" },
];

/** Admin frame: every page inside requires a signed-in staff member. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // The page itself enforces the password-change gate; the frame only needs a signed-in staff member.
  const staff = await requireStaff(undefined, { allowPasswordChange: true });
  const settings = await getSiteSettings();
  // With a temporary password nothing else opens yet, so the menu stays empty.
  const links = staff.mustChangePassword ? [] : nav.filter((n) => [n.permission].flat().some((p) => can(staff, p))).map(({ href, label, pages }) => ({ href, label, pages: pages?.filter((p) => can(staff, p.permission)).map((p) => ({ href: p.href, label: p.label })) }));

  return (
    <div className="flex min-h-dvh flex-col bg-ivory lg:flex-row">
      {/* Phones, tablets and narrow windows: a bar that stays at the top, with one button for the whole menu */}
      <header className="sticky top-0 z-40 bg-forest-deep text-ivory lg:hidden">
        <div className="flex items-center justify-between gap-4 px-5 py-2">
          <Link href="/admin" className="min-w-0">
            <span className="block truncate font-display text-xl font-semibold text-ivory">{settings.brandName}</span>
            <span className="block text-xs text-ivory/70">Admin dashboard</span>
          </Link>
          <AdminMenuButton links={links}>
            <div className="mt-3 flex items-center justify-between gap-4 border-t border-ivory/15 px-3 pt-3 text-sm">
              <span className="min-w-0 truncate text-ivory/70">{staff.email}</span>
              <form action={logoutAction}>
                <button type="submit" className="inline-flex min-h-11 items-center gap-2 font-semibold text-gold-soft"><LogOut className="size-4" aria-hidden="true" /> Sign out</button>
              </form>
            </div>
          </AdminMenuButton>
        </div>
      </header>
      <aside className="hidden bg-forest-deep text-ivory lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-64 lg:shrink-0 lg:flex-col">
        <div className="px-5 pb-3 pt-4">
          <Link href="/admin" className="font-display text-2xl font-semibold text-ivory">{settings.brandName}</Link>
          <p className="text-xs text-ivory/70">Admin dashboard</p>
        </div>
        <AdminSidebarNav links={links} />
        <div className="flex items-center justify-between gap-3 border-t border-ivory/10 px-5 py-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{staff.name}</p>
            <p className="truncate text-xs text-ivory/70">{staff.roles.join(", ") || "No role"}</p>
          </div>
          <form action={logoutAction} className="shrink-0">
            <button type="submit" className="inline-flex min-h-9 items-center gap-2 text-sm text-gold-soft hover:underline underline-offset-4">
              <LogOut className="size-4" aria-hidden="true" /> Sign out
            </button>
          </form>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <main className="mx-auto w-full max-w-6xl px-5 py-8 md:px-8">{children}</main>
      </div>
    </div>
  );
}
