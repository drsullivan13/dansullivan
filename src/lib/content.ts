import type { ImageMetadata } from "astro";
import { getCollection } from "astro:content";
import { SECTORS } from "../game/sim/data";

export const posts = async () => (await getCollection("blog")).sort((a, b) => +b.data.date - +a.data.date);
export const recipes = () => getCollection("recipes");
/** Newest first, reading timeframes like "Q4 2025". */
export const projects = async () => {
  const key = (t: string) => { const m = /Q(\d)\s+(\d{4})/.exec(t); return m ? +m[2] * 10 + +m[1] : 0; };
  return (await getCollection("projects")).sort((a, b) => key(b.data.timeframe) - key(a.data.timeframe));
};

export const day = (d: Date) => d.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });

/** The sector that guards a page, if there is one. New pages work fine without. */
export const sectorFor = (href: string) => SECTORS.find((s) => s.href === href);

const media = import.meta.glob<{ default: ImageMetadata }>("/content/media/*.{png,jpg,jpeg,webp}", { eager: true });
export const image = (path?: string) => (path ? media[path.trim()]?.default : undefined);

export const LINKS = [
  { href: "/projects", label: "Projects" },
  { href: "/blog", label: "Writing" },
  { href: "/recipes", label: "Recipes" },
  { href: "/about", label: "About" },
];
