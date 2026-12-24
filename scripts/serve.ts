/** Production server: static files from dist/public, compressed, with sensible caching. */
import { existsSync, statSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dir, "../dist/public");
if (!existsSync(ROOT)) { console.error("Nothing to serve. Run `bun run build` first."); process.exit(1); }
const zipped = new Map<string, Uint8Array<ArrayBuffer>>();
const isFile = (f: string) => existsSync(f) && statSync(f).isFile();

function resolve(url: string): string | null {
  let p: string;
  try { p = decodeURIComponent(url); } catch { return null; }
  const f = path.join(ROOT, path.normalize(p));
  if (f !== ROOT && !f.startsWith(ROOT + path.sep)) return null;
  return [f, path.join(f, "index.html"), f.replace(/\/$/, "") + ".html"].find(isFile) ?? null;
}

const server = Bun.serve({
  hostname: "0.0.0.0",
  port: Number(process.env.PORT ?? 5000),
  async fetch(req) {
    const { pathname } = new URL(req.url), hit = resolve(pathname), file = hit ?? path.join(ROOT, "404.html"), body = Bun.file(file);
    const headers: Record<string, string> = {
      "Content-Type": body.type, "X-Content-Type-Options": "nosniff", "Referrer-Policy": "strict-origin-when-cross-origin", Vary: "Accept-Encoding",
      "Cache-Control": pathname.startsWith("/_astro/") && hit ? "public, max-age=31536000, immutable" : file.endsWith(".html") ? "no-cache" : "public, max-age=3600",
    };
    const status = hit ? 200 : 404;
    if (/text|javascript|json|xml/.test(body.type) && req.headers.get("accept-encoding")?.includes("gzip")) {
      let z = zipped.get(file);
      if (!z) { z = Bun.gzipSync(new Uint8Array(await body.arrayBuffer())); zipped.set(file, z); }
      return new Response(z, { status, headers: { ...headers, "Content-Encoding": "gzip" } });
    }
    return new Response(body, { status, headers });
  },
});
console.log(`Serving on port ${server.port}`);
