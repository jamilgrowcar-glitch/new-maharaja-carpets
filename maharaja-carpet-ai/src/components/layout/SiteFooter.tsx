import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { WhatsAppIcon } from "@/components/ui/WhatsAppIcon";
import { businessAddress, getSiteSettings } from "@/lib/settings";
import { getCategoryTree, getServiceTree } from "@/lib/navigation";
import { getLiveCampaigns } from "@/lib/campaigns";
import { formatIndianPhone, telHref, whatsappLink } from "@/lib/whatsapp";

const linkCls = "text-[0.92rem] text-ivory/75 transition-colors hover:text-gold-soft";

export async function SiteFooter() {
  const [s, categories, services, campaigns] = await Promise.all([getSiteSettings(), getCategoryTree(), getServiceTree(), getLiveCampaigns()]);
  const wa = whatsappLink(s);
  const address = businessAddress(s);
  const year = new Date().getFullYear();
  const social = ([["Facebook", s.socialFacebook], ["Instagram", s.socialInstagram], ["YouTube", s.socialYoutube], ["LinkedIn", s.socialLinkedin]] as const).filter(([, url]) => url);

  return (
    <footer className="site-footer mt-auto bg-forest-deep text-ivory">
      <div className="container-site grid gap-12 py-16 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="max-w-sm">
          <Logo brandName={s.brandName} logoUrl={s.logoUrl} tone="light" />
          {s.tagline && <p className="mt-4 text-ivory/75">{s.tagline}.</p>}

          <dl className="mt-6 space-y-2 text-[0.92rem]">
            {s.phone && (
              <div>
                <dt className="sr-only">Phone</dt>
                <dd><a href={telHref(s.phone)} className={linkCls}>{formatIndianPhone(s.phone)}</a></dd>
              </div>
            )}
            {s.email && (
              <div>
                <dt className="sr-only">Email</dt>
                <dd><a href={`mailto:${s.email}`} className={linkCls}>{s.email}</a></dd>
              </div>
            )}
            {address && (
              <div>
                <dt className="sr-only">Address</dt>
                <dd className="text-ivory/75">{address}</dd>
              </div>
            )}
            {s.businessHours && (
              <div>
                <dt className="sr-only">Opening hours</dt>
                <dd className="text-ivory/75">{s.businessHours}</dd>
              </div>
            )}
          </dl>

          {wa && (
            <a href={wa} target="_blank" rel="noopener noreferrer" className="btn btn-gold mt-6">
              <WhatsAppIcon /> Chat on WhatsApp
            </a>
          )}
          {social.length > 0 && (
            <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2">
              {social.map(([name, url]) => <li key={name}><a href={url} target="_blank" rel="noopener noreferrer" className={linkCls}>{name}</a></li>)}
            </ul>
          )}
        </div>

        <div>
          <h2 className="font-display text-xl text-gold-soft">Services</h2>
          <ul className="mt-4 space-y-2">
            {services.map((sc) => (
              <li key={sc.slug}><Link href={`/services/${sc.slug}`} className={linkCls}>{sc.name}</Link></li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="font-display text-xl text-gold-soft">Shop</h2>
          <ul className="mt-4 space-y-2">
            {categories.map((c) => (
              <li key={c.slug}><Link href={`/shop/${c.slug}`} className={linkCls}>{c.name}</Link></li>
            ))}
            {campaigns.length > 0 && <li><Link href="/offers" className={linkCls}>Offers</Link></li>}
          </ul>
        </div>

        <div>
          <h2 className="font-display text-xl text-gold-soft">Company</h2>
          <ul className="mt-4 space-y-2">
            <li><Link href="/about" className={linkCls}>About Us</Link></li>
            <li><Link href="/projects" className={linkCls}>Projects</Link></li>
            <li><Link href="/contact" className={linkCls}>Contact Us</Link></li>
            <li><Link href="/request-a-quote" className={linkCls}>Request a Quote</Link></li>
            <li><Link href="/book-a-service" className={linkCls}>Book a Service</Link></li>
          </ul>
          <h2 className="mt-8 font-display text-xl text-gold-soft">Policies</h2>
          <ul className="mt-4 space-y-2">
            <li><Link href="/policies/privacy" className={linkCls}>Privacy Policy</Link></li>
            <li><Link href="/policies/terms" className={linkCls}>Terms and Conditions</Link></li>
            <li><Link href="/policies/shipping" className={linkCls}>Shipping Policy</Link></li>
            <li><Link href="/policies/returns" className={linkCls}>Return and Refund Policy</Link></li>
            <li><Link href="/policies/cancellation" className={linkCls}>Cancellation Policy</Link></li>
          </ul>
        </div>
      </div>

      <div className="border-t border-ivory/10">
        <div className="container-site flex flex-col gap-2 py-6 text-[0.82rem] text-ivory/60 sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} {s.brandName}. All rights reserved.</p>
          {s.gstin && <p>GSTIN {s.gstin}</p>}
        </div>
      </div>
    </footer>
  );
}
