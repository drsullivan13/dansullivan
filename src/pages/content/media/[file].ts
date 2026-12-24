import fs from "node:fs/promises";
import path from "node:path";
import type { APIRoute } from "astro";

const DIR = path.resolve("content/media");
const TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", svg: "image/svg+xml", mp4: "video/mp4", webm: "video/webm" };

/** Keeps /content/media/* URLs working for markdown bodies and old links. */
export const getStaticPaths = async () => (await fs.readdir(DIR)).map((file) => ({ params: { file } }));
export const GET: APIRoute = async ({ params }) => {
  const f = path.basename(params.file!);
  return new Response(new Uint8Array(await fs.readFile(path.join(DIR, f))), { headers: { "Content-Type": TYPES[f.split(".").pop()!.toLowerCase()] ?? "application/octet-stream" } });
};
