/**
 * The public address of the website, without a slash at the end. NEXT_PUBLIC_SITE_URL when you set it (your own
 * domain), otherwise the address Vercel gave the project.
 */
export const siteAddress = () =>
  (process.env.NEXT_PUBLIC_SITE_URL?.trim() || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")).replace(/\/$/, "");
