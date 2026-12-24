import sitemap from "@astrojs/sitemap";
import { defineConfig } from "astro/config";

// Vercel sets the second one to the site's own domain, custom or not.
const site = process.env.SITE_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:4321");

export default defineConfig({
  site,
  trailingSlash: "ignore",
  integrations: [sitemap()],
  devToolbar: { enabled: false },
  prefetch: { prefetchAll: true, defaultStrategy: "hover" },
  server: { allowedHosts: true },
});
