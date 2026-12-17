/** A small stand-in for Supabase Storage, only for tests: same addresses, same answers, files kept in memory. */
import { createServer } from "node:http";

export async function startFakeStorage(key: string, port = 0) {
  const files = new Map<string, { data: Buffer; type: string }>();
  const buckets = new Map<string, { public: boolean }>();
  /** Set to make every call fail, as when Supabase is down. */
  const state = { broken: false };
  const server = createServer((req, res) => {
    const parts: Buffer[] = [];
    req.on("data", (d) => parts.push(d));
    req.on("end", () => {
      const body = Buffer.concat(parts);
      const say = (status: number, json: unknown) => res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(json));
      const missing = () => say(400, { statusCode: "404", error: "not_found", message: "Object not found" });
      if (state.broken) return say(500, { message: "down" });
      const at = (req.url ?? "").replace(/^\/storage\/v1\//, "");
      const open = /^object\/public\/([^/]+)\/(.+)$/.exec(at);
      if (open) return buckets.get(open[1])?.public && files.has(`${open[1]}/${open[2]}`) ? res.writeHead(200).end(files.get(`${open[1]}/${open[2]}`)!.data) : missing();
      // As Supabase does: a new secret key counts only in "apikey", and is refused as a Bearer token.
      if (req.headers.apikey !== key || (key.startsWith("sb_") && req.headers.authorization)) return say(403, { statusCode: "403", error: "Unauthorized", message: "Invalid Compact JWS" });
      if (at === "bucket" && req.method === "POST") {
        const b = JSON.parse(body.toString()) as { name: string; public: boolean };
        if (buckets.has(b.name)) return say(400, { statusCode: "409", error: "Duplicate", message: "The resource already exists" });
        buckets.set(b.name, { public: b.public });
        return say(200, { name: b.name });
      }
      const bucket = /^bucket\/([^/]+)$/.exec(at);
      if (bucket) return buckets.has(bucket[1]) ? say(200, { id: bucket[1], ...buckets.get(bucket[1]) }) : say(400, { statusCode: "404", error: "Bucket not found", message: "Bucket not found" });
      const list = /^object\/list\/([^/]+)$/.exec(at);
      if (list) {
        const { prefix, limit, offset } = JSON.parse(body.toString()) as { prefix: string; limit: number; offset: number };
        const start = `${list[1]}/${prefix ? `${prefix}/` : ""}`;
        const inside = [...files.keys()].filter((k) => k.startsWith(start)).map((k) => k.slice(start.length));
        const found = [...new Set(inside.map((k) => k.split("/")[0]))].sort().map((name) => ({ name, id: inside.includes(name) ? `id-${name}` : null }));
        return say(200, found.slice(offset, offset + limit));
      }
      const get = /^object\/authenticated\/(.+)$/.exec(at);
      if (get && req.method === "GET") {
        const f = files.get(get[1]);
        return f ? res.writeHead(200, { "Content-Type": f.type }).end(f.data) : missing();
      }
      const one = /^object\/([^/]+)(?:\/(.+))?$/.exec(at);
      if (!one || !buckets.has(one[1])) return say(400, { statusCode: "404", error: "Bucket not found", message: "Bucket not found" });
      if (req.method === "DELETE" && !one[2]) {
        for (const p of (JSON.parse(body.toString()) as { prefixes: string[] }).prefixes) files.delete(`${one[1]}/${p}`);
        return say(200, []);
      }
      if (req.method === "POST" && one[2]) {
        files.set(`${one[1]}/${one[2]}`, { data: body, type: req.headers["content-type"] ?? "" });
        return say(200, { Key: `${one[1]}/${one[2]}` });
      }
      say(404, { message: "no such address" });
    });
  });
  await new Promise<void>((r) => server.listen(port, "127.0.0.1", r));
  return { url: `http://127.0.0.1:${(server.address() as { port: number }).port}`, files, buckets, state, stop: () => new Promise((r) => server.close(r)) };
}
