import { PrismaPg } from "@prisma/adapter-pg";

/**
 * How the website and its scripts connect to PostgreSQL (Supabase).
 *
 * - DATABASE_URL: the "Transaction pooler" address (port 6543). Made for Vercel, where many small copies of the site run.
 * - The connection is always encrypted, except to this same computer.
 * - DATABASE_CA_CERT (optional, recommended): Supabase's certificate. With it the site also checks that it is really
 *   talking to Supabase and not to someone in between.
 */
export function connectionOptions(address = process.env.DATABASE_URL) {
  if (!address) throw new Error("DATABASE_URL is not set. See VERCEL-GUIDE.md.");
  if (!/^postgres(ql)?:\/\//.test(address)) throw new Error("DATABASE_URL must start with postgresql:// (this version uses Supabase, not SQLite).");
  let url: URL;
  try {
    url = new URL(address);
  } catch {
    // The address itself is not repeated here: it holds the password.
    throw new Error("DATABASE_URL could not be read. A password with signs like @ # / ? must be written in its encoded form, or choose one with only letters and numbers.");
  }
  const own = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  // These are for other programs; encryption is decided below.
  for (const k of ["sslmode", "sslrootcert", "pgbouncer", "connection_limit"]) url.searchParams.delete(k);
  const ca = process.env.DATABASE_CA_CERT?.replaceAll("\\n", "\n").trim();
  return {
    connectionString: url.toString(),
    ssl: own ? undefined : ca ? { ca, rejectUnauthorized: true } : { rejectUnauthorized: false },
    max: 5,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
  };
}

export const databaseAdapter = (address?: string) =>
  new PrismaPg(connectionOptions(address), { onPoolError: (e) => console.error("Database connection lost; a new one will be made.", e.message) });
