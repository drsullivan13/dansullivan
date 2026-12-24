import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const md = (dir: string) => glob({ pattern: "**/*.md", base: `./content/${dir}` });

const projects = defineCollection({
  loader: md("projects"),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    technologies: z.array(z.string()).default([]),
    role: z.string().default(""),
    timeframe: z.string().default(""),
    architecture: z.string().default(""),
    preview: z.string().optional(),
    demoUrl: z.url().optional(),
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
    ingredients: z.array(z.string()).default([]),
  }),
});

export const collections = { projects, blog, recipes };
