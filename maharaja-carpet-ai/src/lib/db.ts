import "server-only";
import { PrismaClient, type Prisma } from "@/generated/prisma/client";
import { databaseAdapter } from "@/lib/db-connection";

type Tx = Prisma.TransactionClient;
type TxOptions = { maxWait?: number; timeout?: number };

const client = () => new PrismaClient({ adapter: databaseAdapter() });

// Re-use one client during development so hot reloads don't open new connections.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };
const base = globalForPrisma.prisma ?? client();
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = base;

/**
 * Runs a piece of work that others with the same name have to wait for, also on other copies of the website.
 * Needed where something is first counted or checked and then changed: stock, booking places, invoice numbers,
 * coupon limits, sign-in tries. The database lets go of the lock by itself when the work ends or fails.
 */
export function inTurn<T>(name: string, work: (tx: Tx) => Promise<T>, options?: TxOptions): Promise<T> {
  return base.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(727, hashtext(${name}))`;
      return work(tx);
    },
    { maxWait: 10_000, timeout: 15_000, ...options },
  );
}

/**
 * The single database connection used by the whole app.
 * Every db.$transaction(async (tx) => ...) takes turns with the others, so its checks stay true until it is finished.
 */
export const db = new Proxy(base, {
  get(target, key) {
    if (key === "$transaction") {
      return (work: unknown, options?: TxOptions) =>
        typeof work === "function" ? inTurn("shop", work as (tx: Tx) => Promise<unknown>, options) : target.$transaction(work as Prisma.PrismaPromise<unknown>[]);
    }
    return Reflect.get(target, key, target);
  },
}) as PrismaClient;
