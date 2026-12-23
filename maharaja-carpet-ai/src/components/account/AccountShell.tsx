import Link from "next/link";
import { CalendarDays, FileText, Heart, LayoutDashboard, LogOut, MapPin, Package, UserRound } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { customerLogoutAction } from "@/actions/account";

const links = [
  { href: "/account", label: "Overview", icon: LayoutDashboard },
  { href: "/account/orders", label: "Orders", icon: Package },
  { href: "/account/bookings", label: "Bookings", icon: CalendarDays },
  { href: "/account/quotes", label: "Quotations", icon: FileText },
  { href: "/wishlist", label: "Wishlist", icon: Heart },
  { href: "/account/addresses", label: "Addresses", icon: MapPin },
  { href: "/account/profile", label: "Profile and password", icon: UserRound },
];

/** Frame for the signed-in account pages: title, side menu and sign-out. */
export function AccountShell({ title, current, children }: { title: string; current: string; children: React.ReactNode }) {
  return (
    <>
      <PageHeader title={title} crumbs={current === "/account" ? [{ label: "My account" }] : [{ label: "My account", href: "/account" }, { label: title }]} />
      <div className="container-site grid gap-8 py-10 lg:grid-cols-[14rem_1fr]">
        <nav aria-label="My account">
          <ul className="flex gap-1 overflow-x-auto lg:flex-col">
            {links.map(({ href, label, icon: Icon }) => (
              <li key={href} className="shrink-0">
                <Link
                  href={href}
                  aria-current={href === current ? "page" : undefined}
                  className={`flex min-h-11 items-center gap-3 rounded-md px-3 text-[0.95rem] ${href === current ? "bg-forest text-white" : "text-charcoal hover:bg-white"}`}
                >
                  <Icon className="size-4" aria-hidden="true" /> {label}
                </Link>
              </li>
            ))}
            <li className="shrink-0">
              <form action={customerLogoutAction}>
                <button type="submit" className="flex min-h-11 w-full items-center gap-3 rounded-md px-3 text-[0.95rem] text-stone hover:bg-white hover:text-red-800">
                  <LogOut className="size-4" aria-hidden="true" /> Sign out
                </button>
              </form>
            </li>
          </ul>
        </nav>
        <div className="min-w-0">{children}</div>
      </div>
    </>
  );
}
