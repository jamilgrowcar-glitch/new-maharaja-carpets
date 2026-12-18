import Link from "next/link";

/** What visitors read when a page, product or service does not exist. */
export function PageNotFound() {
  return (
    <div className="container-site py-24 text-center">
      <p className="font-display text-7xl font-semibold text-gold-ink">404</p>
      <h1 className="mt-4 text-4xl">We could not find that page</h1>
      <p className="mx-auto mt-3 max-w-md text-stone">The link may be old, or the page may have moved. Try searching instead.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/" className="btn btn-primary">Go to homepage</Link>
        <Link href="/search" className="btn btn-outline">Search the site</Link>
      </div>
    </div>
  );
}
