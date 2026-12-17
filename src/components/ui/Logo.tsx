import Link from "next/link";

type Props = {
  brandName: string;
  logoUrl?: string | null;
  tone?: "dark" | "light";
};

/**
 * Brand mark: the letter N, chosen by the owner, with a gold carpet strip as its slanted stroke, next to
 * the brand name. The same drawing is the browser tab icon (src/app/icon.svg). If a logo image is uploaded in settings, it is used instead.
 */
export function Logo({ brandName, logoUrl, tone = "dark" }: Props) {
  const text = tone === "dark" ? "text-forest-deep" : "text-ivory";
  return (
    <Link href="/" className={`inline-flex items-center gap-2.5 ${text}`} aria-label={`${brandName}, home`}>
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logoUrl} alt="" className="h-10 w-auto" />
      ) : (
        <svg viewBox="0 0 35 34" className="h-7 w-auto shrink-0 sm:h-8" aria-hidden="true">
          <path d="M0 0h5.5v34H0zM29.5 0H35v34h-5.5z" fill="currentColor" />
          <path d="M0 0h8.5L35 34h-8.5z" fill="var(--logo-mark, var(--color-gold))" />
        </svg>
      )}
      <span className="brand-name max-w-[9.6em] font-display text-[1.05rem] font-semibold leading-[1.08] tracking-tight sm:text-[1.2rem] lg:max-w-none lg:whitespace-nowrap lg:text-[1.3rem] lg:leading-none 2xl:text-[1.45rem]">{brandName}</span>
    </Link>
  );
}
