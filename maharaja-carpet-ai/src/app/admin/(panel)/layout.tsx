import type { Metadata } from "next";
import Link from "next/link";
import { Bell, LogOut } from "lucide-react";
import { requireStaff, can } from "@/lib/auth";
import { getSiteSettings } from "@/lib/settings";
import { logoutAction } from "@/actions/admin-auth";
import { AdminMenuButton, AdminSidebarNav } from "@/components/admin/AdminNav";
import type { Permission } from "@/lib/permissions";
import { unreadCount } from "@/lib/ai/notify";

export const metadata: Metadata = { title: { default: "Admin", template: "%s | Admin" }, robots: { index: false, follow: false } };

type NavItem = { href: string; label: string; permission: Permission | Permission[]; pages?: { href: string; label: string; permission: Permission }[] };

const nav: NavItem[] = [
  { href: "/admin", label: "Dashboard", permission: "dashboard.view" },
  {
    href: "/admin/ai", label: "AI Business Centre", permission: ["ai.dashboard", "leads.view", "inbox.view", "ai.assistant", "complaints.edit", "approvals.decide", "automation.manage"],
    pages: [
      { href: "/admin/ai", label: "Owner dashboard", permission: "ai.dashboard" },
      { href: "/admin/ai/approvals", label: "Approvals", permission: "ai.dashboard" },
      { href: "/admin/ai/leads", label: "Leads (CRM)", permission: "leads.view" },
      { href: "/admin/ai/follow-ups", label: "Follow-ups", permission: "leads.view" },
      { href: "/admin/ai/inbox", label: "Chats", permission: "inbox.view" },
      { href: "/admin/ai/assistant", label: "AI assistants", permission: "ai.assistant" },
      { href: "/admin/ai/complaints", label: "Complaints", permission: "complaints.edit" },
      { href: "/admin/ai/automation", label: "Automation settings", permission: "automation.manage" },
    ],
  },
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
  const [settings, unread] = await Promise.all([getSiteSettings(), staff.mustChangePassword ? 0 : unreadCount(staff.id)]);
  const bell = (
    <Link href="/admin/ai/notifications" className="relative inline-flex size-10 shrink-0 items-center justify-center rounded-md text-gold-soft hover:bg-forest" aria-label={unread ? `Notifications, ${unread} new` : "Notifications"}>
      <Bell className="size-5" aria-hidden="true" />
      {unread > 0 && <span className="absolute -right-0.5 -top-0.5 min-w-5 rounded-pill bg-gold px-1 text-center text-xs font-semibold leading-5 text-on-gold">{unread > 99 ? "99+" : unread}</span>}
    </Link>
  );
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
          <div className="flex items-center gap-2">
          {!staff.mustChangePassword && bell}
          <AdminMenuButton links={links}>
            <div className="mt-3 flex items-center justify-between gap-4 border-t border-ivory/15 px-3 pt-3 text-sm">
              <span className="min-w-0 truncate text-ivory/70">{staff.email}</span>
              <form action={logoutAction}>
                <button type="submit" className="inline-flex min-h-11 items-center gap-2 font-semibold text-gold-soft"><LogOut className="size-4" aria-hidden="true" /> Sign out</button>
              </form>
            </div>
          </AdminMenuButton>
          </div>
        </div>
      </header>
      <aside className="hidden bg-forest-deep text-ivory lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-64 lg:shrink-0 lg:flex-col">
        <div className="flex items-start justify-between gap-2 px-5 pb-3 pt-4">
          <div className="min-w-0">
            <Link href="/admin" className="font-display text-2xl font-semibold text-ivory">{settings.brandName}</Link>
            <p className="text-xs text-ivory/70">Admin dashboard</p>
          </div>
          {!staff.mustChangePassword && bell}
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
