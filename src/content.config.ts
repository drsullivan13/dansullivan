import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const md = (dir: string) => glob({ pattern: "**/*.md", base: `./content/${dir}` });

const world = z.enum(["arcade", "ocean", "eye", "paper", "pasta", "words", "star", "moon", "city"]);

const projects = defineCollection({
  loader: md("projects"),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    technologies: z.array(z.string()).default([]),
    role: z.string().default(""),
    timeframe: z.string().default(""),
    /** Its exact place on the timeline, when the timeframe is too vague to order it. */
    date: z.coerce.date().optional(),
    architecture: z.string().default(""),
    /** Its planet, for projects no sector guards. */
    world: world.default("city"),
    preview: z.string().optional(),
    /** A video with sound, shown in place of the preview, which becomes its poster. */
    film: z.string().optional(),
    demoUrl: z.url().or(z.string().startsWith("/")).optional(),
    projectLink: z.url().optional(),
  }),
});

const blog = defineCollection({
  loader: md("blog"),
  schema: z.object({
    title: z.string(),
    subtitle: z.string().default(""),
    date: z.coerce.date(),
    readTime: z.string().default(""),
    tags: z.array(z.string()).default([]),
    /** A playable demo of the essay's idea, from src/components/Toy.astro. */
    toy: z.enum(["button", "frames", "depth"]).optional(),
  }),
});

const recipes = defineCollection({
  loader: md("recipes"),
  schema: z.object({
    title: z.string(),
    description: z.string().default(""),
    prepTime: z.string().default(""),
    cookTime: z.string().default(""),
    totalTime: z.string().default(""),
    tags: z.array(z.string()).default([]),
    emoji: z.string().default(""),
    /** Where it sits on the timeline. */
    date: z.coerce.date().optional(),
    ingredients: z.array(z.string()).default([]),
  }),
});

/** Moments with no page of their own: a move, a job, a launch. Each becomes a stop on the voyage. */
const journey = defineCollection({
  loader: md("journey"),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    world: world.default("moon"),
    link: z.string().optional(),
    linkLabel: z.string().default("Have a look"),
  }),
});

export const collections = { projects, blog, recipes, journey };
