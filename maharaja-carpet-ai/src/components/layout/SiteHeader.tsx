import Link from "next/link";
import { Heart, ShoppingBag, UserRound, Search } from "lucide-react";
import { Logo } from "@/components/ui/Logo";
import { WhatsAppIcon } from "@/components/ui/WhatsAppIcon";
import { AnnouncementBar } from "./AnnouncementBar";
import { DesktopNav } from "./DesktopNav";
import { MobileNav } from "./MobileNav";
import { buildNav } from "./nav-model";
import { getAnnouncements, getSiteSettings } from "@/lib/settings";
import { getLiveCampaigns } from "@/lib/campaigns";
import { getCategoryTree, getServiceTree } from "@/lib/navigation";
import { formatIndianPhone, whatsappLink } from "@/lib/whatsapp";
import { cartLineCount } from "@/lib/cart";
import { getCurrentCustomer } from "@/lib/customer-auth";
import { db } from "@/lib/db";
import { FOR_SALE } from "@/lib/for-sale";

const iconBtn =
  "grid size-11 place-items-center rounded-full text-forest-deep transition-colors hover:bg-ivory-deep hover:text-forest";

export async function SiteHeader() {
  const [settings, announcements, categories, services, cartCount, customer, campaigns] = await Promise.all([
    getSiteSettings(),
    getAnnouncements(),
    getCategoryTree(),
    getServiceTree(),
    cartLineCount(),
    getCurrentCustomer(),
    getLiveCampaigns(),
  ]);
  const barCampaigns = campaigns.filter((c) => c.showInBar).map((c) => ({ id: c.id, message: c.title, linkUrl: `/offers/${c.slug}` }));
  const wishCount = customer ? await db.wishlistItem.count({ where: { userId: customer.id, product: FOR_SALE } }) : 0;
  const nav = buildNav(categories, services);
  const wa = whatsappLink(settings);
  const phone = settings.phone ? formatIndianPhone(settings.phone) : "";

  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded focus:bg-white focus:px-4 focus:py-2">
        Skip to content
      </a>
      <AnnouncementBar items={[...barCampaigns, ...announcements]} />
      <header className="site-header sticky top-0 z-40 border-b border-ivory-deep bg-ivory/95 backdrop-blur supports-[backdrop-filter]:bg-ivory/85">
        <div className="container-site flex h-[4.5rem] items-center gap-2 sm:gap-3 lg:gap-6">
          {/* The top of the page shows the name without "NEW" (owner's choice); everywhere else keeps the full name. */}
          <Logo brandName={settings.brandName.replace(/^new\s+/i, "")} logoUrl={settings.logoUrl} />

          <form action="/search" role="search" className="header-search relative ml-auto hidden max-w-md flex-1 md:block lg:ml-4">
            <label htmlFor="header-search" className="sr-only">Search products and services</label>
            <input
              id="header-search"
              name="q"
              type="search"
              placeholder="Search flooring, blinds, sofas…"
              className="h-11 w-full rounded-full border border-ivory-deep bg-white pl-5 pr-12 text-[0.93rem] outline-none transition-colors placeholder:text-stone/80 focus:border-forest"
            />
            <button type="submit" className="absolute right-1 top-1 grid size-9 place-items-center rounded-full bg-forest text-white hover:bg-forest-deep" aria-label="Search">
              <Search className="size-4" aria-hidden="true" />
            </button>
          </form>

          <div className="ml-auto flex items-center gap-0.5 md:ml-0">
            {wa && (
              <a href={wa} target="_blank" rel="noopener noreferrer" className={`${iconBtn} hidden sm:grid`} aria-label="Chat with us on WhatsApp">
                <WhatsAppIcon className="size-[1.35rem]" />
              </a>
            )}
            <Link href="/search" className={`${iconBtn} md:hidden`} aria-label="Search">
              <Search className="size-5" aria-hidden="true" />
            </Link>
            <Link href={customer ? "/account" : "/account/login"} className={`${iconBtn} relative hidden sm:grid`} aria-label={customer ? `My account (signed in as ${customer.name})` : "Sign in or create an account"}>
              <UserRound className="size-5" aria-hidden="true" />
              {customer && <span className="absolute bottom-1.5 right-1.5 size-2.5 rounded-full border-2 border-ivory bg-forest" aria-hidden="true" />}
            </Link>
            <Link href="/wishlist" className={`${iconBtn} relative hidden min-[440px]:grid`} aria-label={wishCount ? `Wishlist, ${wishCount} saved` : "Wishlist"}>
              <Heart className="size-5" aria-hidden="true" />
              {wishCount > 0 && (
                <span className="absolute right-0.5 top-0.5 grid min-w-5 place-items-center rounded-full bg-forest px-1 text-[0.7rem] font-bold leading-5 text-white header-count" aria-hidden="true">
                  {wishCount}
                </span>
              )}
            </Link>
            <Link href="/cart" className={`${iconBtn} relative`} aria-label={cartCount ? `Shopping cart, ${cartCount} ${cartCount === 1 ? "item" : "items"}` : "Shopping cart"}>
              <ShoppingBag className="size-5" aria-hidden="true" />
              {cartCount > 0 && (
                <span className="absolute right-0.5 top-0.5 grid min-w-5 place-items-center rounded-full bg-gold px-1 text-[0.7rem] font-bold leading-5 text-on-gold" aria-hidden="true">
                  {cartCount}
                </span>
              )}
            </Link>
          </div>

          <div className="hidden items-center gap-2 xl:flex">
            <Link href="/request-a-quote" className="btn btn-outline">Get a Quote</Link>
            <Link href="/book-a-service" className="btn btn-primary">Book a Service</Link>
          </div>

          <MobileNav items={nav} whatsappHref={wa} phone={phone} />
        </div>
        <DesktopNav items={nav} />
      </header>
    </>
  );
}
