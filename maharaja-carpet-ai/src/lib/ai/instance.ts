import "server-only";
import { db } from "@/lib/db";

export const INSTANCE_NAME = "maharaja-carpet-ai";

/** Throws unless the database carries this copy's own marker row (written by its AI migration). */
export async function assertOwnDatabase() {
  let name: string | undefined;
  try {
    name = (await db.platformInstance.findUnique({ where: { id: 1 } }))?.name;
  } catch {
    name = undefined;
  }
  if (name !== INSTANCE_NAME) {
    throw new Error(
      "STOPPED: this is maharaja-carpet-ai, but DATABASE_URL points at a database that is not its own " +
        "(it may be the live website's). Give the AI copy its own database and run its migrations (npm run db:deploy).",
    );
  }
}
