import rss from "@astrojs/rss";
import type { APIContext } from "astro";
import { posts } from "../lib/content";
export const GET = async (c: APIContext) => rss({
  title: "Dan Sullivan", description: "Writing by Dan Sullivan", site: c.site!,
  items: (await posts()).map((p) => ({ title: p.data.title, description: p.data.subtitle, pubDate: p.data.date, link: `/blog/${p.id}` })),
});
