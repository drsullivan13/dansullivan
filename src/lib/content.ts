import type { ImageMetadata } from "astro";
import { getCollection } from "astro:content";
import type { Stop, World } from "../cosmos/universe";
import { SECTORS } from "../game/sim/data";

export const posts = async () => (await getCollection("blog")).sort((a, b) => +b.data.date - +a.data.date);
export const recipes = () => getCollection("recipes");
/** Reads "Q4 2025" as the middle of that quarter, and "2025" as the middle of the year. */
export const when = (t: string): Date | undefined => {
  const q = /Q(\d)\s+(\d{4})/.exec(t), y = /\b(\d{4})\b/.exec(t);
  return q ? new Date(Date.UTC(+q[2], +q[1] * 3 - 2, 15)) : y ? new Date(Date.UTC(+y[1], 6, 1)) : undefined;
};
/** Newest first. */
export const projects = async () => (await getCollection("projects")).sort((a, b) => +(when(b.data.timeframe) ?? 0) - +(when(a.data.timeframe) ?? 0));

export const day = (d: Date) => d.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });

/** The sector that guards a page, if there is one. New pages work fine without. */
export const sectorFor = (href: string) => SECTORS.find((s) => s.href === href);

const media = import.meta.glob<{ default: ImageMetadata }>("/content/media/*.{png,jpg,jpeg,webp}", { eager: true });
export const image = (path?: string) => (path ? media[path.trim()]?.default : undefined);

export const LINKS = [
  { href: "/#journey", label: "Journey" },
  { href: "/projects", label: "Projects" },
  { href: "/blog", label: "Writing" },
  { href: "/recipes", label: "Recipes" },
  { href: "/about", label: "About" },
];

/** Everything a visitor can fly past, newest first, with what to say about it when they arrive. */
export interface Landmark extends Stop { label: string; text: string; cta: string }
const GUARDED: World[] = ["ocean", "eye", "paper", "pasta", "star"];
export async function landmarks(): Promise<Landmark[]> {
  const world = (href: string, other: World) => { const s = sectorFor(href); return { boss: s?.id, world: s ? GUARDED[s.id - 1] : other }; };
  const all: Landmark[] = [
    ...(await projects()).map((p): Landmark => ({ id: p.id, kind: "project", href: `/projects/${p.id}`, title: p.data.title, text: p.data.description, date: when(p.data.timeframe)?.getTime(), label: p.data.timeframe, cta: "Land here", ...world(`/projects/${p.id}`, "city") })),
    ...(await posts()).map((p): Landmark => ({ id: p.id, kind: "post", href: `/blog/${p.id}`, title: p.data.title, text: p.data.subtitle, date: +p.data.date, label: day(p.data.date), cta: "Read it", ...world(`/blog/${p.id}`, "words") })),
    ...(await recipes()).map((r): Landmark => ({ id: r.id, kind: "recipe", href: `/recipes/${r.id}`, title: r.data.title, text: r.data.description, date: r.data.date?.getTime(), label: r.data.date ? day(r.data.date) : "", cta: "Cook it", ...world(`/recipes/${r.id}`, "pasta") })),
    ...(await getCollection("journey")).map((m): Landmark => ({ id: m.id, kind: "moment", href: m.data.link, title: m.data.title, text: m.body ?? "", date: +m.data.date, label: day(m.data.date), cta: m.data.linkLabel, world: m.data.world })),
  ].sort((a, b) => (b.date ?? 0) - (a.date ?? 0));
  all.push({ id: "origin", kind: "origin", href: "/about", title: "Before all that, there was Dan", text: "This is as far back as the tape goes. Everything out here started with one engineer who likes learning new technologies and building things.", label: "Where it starts", cta: "Meet Dan", world: "star", boss: 5 });
  return all;
}
