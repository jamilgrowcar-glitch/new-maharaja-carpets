/**
 * A real PostgreSQL in memory, only for tests (PGlite). It listens on this computer only, speaks PostgreSQL's own
 * language, and starts with the website's migrations. Nothing is installed and nothing is kept.
 * It has one worker, so it can't prove what happens when two things run at exactly the same moment.
 */
import { readdirSync, readFileSync } from "node:fs";
import { createServer, type Socket } from "node:net";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";

const READY = 0x5a; // "Z": the server is done; the byte after the length tells if a transaction is open

/** Cuts the waiting bytes into whole messages. The very first one of a connection has no letter in front. */
function whole(buf: Buffer, first: boolean) {
  const at = first ? 0 : 1;
  if (buf.length < at + 4) return 0;
  const size = at + buf.readInt32BE(at);
  return buf.length >= size ? size : 0;
}

export async function startPostgres(migrations: string, port = 0, dataDir?: string) {
  const pg = await PGlite.create(dataDir);
  const fresh = !(await pg.query("select 1 from pg_tables where schemaname = 'public' and tablename = 'SiteSetting'")).rows.length;
  if (fresh) {
    // The two kinds of visitors of Supabase's Data API, so that the tests can check they get nothing.
    await pg.exec("CREATE ROLE anon; CREATE ROLE authenticated; GRANT USAGE ON SCHEMA public TO anon, authenticated; ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated;");
    for (const d of readdirSync(migrations, { withFileTypes: true }).filter((x) => x.isDirectory()).map((x) => x.name).sort()) {
      await pg.exec(readFileSync(path.join(migrations, d, "migration.sql"), "utf8"));
    }
  }

  // One worker for all connections: whoever has an open transaction keeps it until that ends.
  let holder: Socket | null = null;
  const waiting: (() => void)[] = [];
  const sockets = new Set<Socket>();
  const take = async (s: Socket) => {
    while (holder && holder !== s) await new Promise<void>((r) => waiting.push(r));
    holder = s;
  };
  const letGo = (s: Socket) => {
    if (holder !== s) return;
    holder = null;
    waiting.splice(0).forEach((r) => r());
  };

  const server = createServer((socket) => {
    sockets.add(socket);
    socket.setNoDelay(true);
    let buf = Buffer.alloc(0);
    let first = true;
    let inTransaction = false;
    let busy = false;
    const work = async () => {
      if (busy) return;
      busy = true;
      try {
        for (let size = whole(buf, first); size; size = whole(buf, first)) {
          const message = buf.subarray(0, size);
          buf = buf.subarray(size);
          if (first && size === 8) {
            socket.write("N"); // asked for encryption: not on this computer
            continue;
          }
          if (!first && message[0] === 0x58) return void socket.end(); // "X": goodbye
          first = false;
          await take(socket);
          const answer = Buffer.from(await pg.execProtocolRaw(new Uint8Array(message)));
          if (!socket.destroyed && answer.length) socket.write(answer);
          // Give the worker back only between transactions.
          for (let i = 0; i + 5 <= answer.length; i += 1 + answer.readInt32BE(i + 1)) {
            if (answer[i] !== READY) continue;
            inTransaction = answer[i + 5] !== 0x49; // "I": no transaction open
            if (!inTransaction) letGo(socket);
          }
        }
      } catch (e) {
        console.error("test database:", e);
        socket.destroy();
      } finally {
        busy = false;
      }
    };
    socket.on("data", (d) => {
      buf = Buffer.concat([buf, d as Buffer]);
      void work();
    });
    socket.on("error", () => {});
    socket.on("close", async () => {
      sockets.delete(socket);
      if (holder === socket) {
        if (inTransaction) await pg.exec("ROLLBACK").catch(() => {});
        letGo(socket);
      }
    });
  });
  await new Promise<void>((r) => server.listen(port, "127.0.0.1", r));
  const address = server.address() as { port: number };
  return {
    pg,
    url: `postgresql://postgres:test@127.0.0.1:${address.port}/postgres`,
    stop: async () => {
      sockets.forEach((s) => s.destroy());
      await new Promise((r) => server.close(r));
      await pg.close();
    },
  };
}
