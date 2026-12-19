/**
 * Runs the real admin pages and actions against a throwaway database and folder.
 * The project's own database, uploads, .env and accounts are never read or changed:
 * every account here exists only for the length of one test run.
 */
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { vi } from "vitest";
import { startPostgres } from "./postgres";

const project = process.cwd();
export const tmp = mkdtempSync(path.join(os.tmpdir(), "maharaja-test-"));
const server = await startPostgres(path.join(project, "prisma", "migrations"));
/** The database itself, for looking past the website's own code. */
export const pg = server.pg;

process.env.DATABASE_URL = server.url;
for (const k of Object.keys(process.env)) if (/^(SUPABASE|DATABASE_CA|VERCEL)/.test(k)) delete process.env[k];
for (const k of Object.keys(process.env)) if (/^(RAZORPAY|SMTP)_/.test(k)) delete process.env[k];
// Uploads and stored photos go to the temporary folder too.
process.cwd = () => tmp;

/** The "browser" cookies of whoever is signed in. */
export const jar = new Map<string, string>();

export class Redirect extends Error {
  constructor(public url: string) {
    super(`redirect to ${url}`);
  }
}
export class NotFound extends Error {}

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {}, revalidateTag: () => {} }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "user-agent": "automatic test" }),
  cookies: async () => ({
    get: (k: string) => (jar.has(k) ? { name: k, value: jar.get(k)! } : undefined),
    set: (k: string, v: string) => void jar.set(k, v),
    delete: (k: string) => void jar.delete(k),
  }),
}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Redirect(url);
  },
  notFound: () => {
    throw new NotFound();
  },
  usePathname: () => "/admin",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push() {}, replace() {}, refresh() {} }),
}));

export const cleanUp = async () => {
  await server.stop();
  rmSync(tmp, { recursive: true, force: true, maxRetries: 5 });
};

type Value = string | number | boolean | File | null | undefined | (string | number | File)[];
/** Builds a form post. true = ticked box; false/null = left out; arrays repeat the field. */
export function form(values: Record<string, Value>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(values)) {
    for (const x of Array.isArray(v) ? v : [v]) {
      if (x === null || x === undefined || x === false) continue;
      if (x instanceof File) fd.append(k, x);
      else fd.append(k, x === true ? "on" : String(x));
    }
  }
  return fd;
}

/** Where a call redirected to, or its result. */
export async function outcome<T>(fn: () => Promise<T>): Promise<{ to?: string; value?: T }> {
  try {
    return { value: await fn() };
  } catch (e) {
    if (e instanceof Redirect) return { to: e.url };
    throw e;
  }
}
