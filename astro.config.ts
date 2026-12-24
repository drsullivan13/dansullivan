import sitemap from "@astrojs/sitemap";
import { defineConfig } from "astro/config";

export default defineConfig({
  site: process.env.SITE_URL ?? "https://portfolio-arcade.replit.app",
  outDir: "./dist/public",
  trailingSlash: "ignore",
  integrations: [sitemap()],
  devToolbar: { enabled: false },
  prefetch: { prefetchAll: true, defaultStrategy: "hover" },
  server: { allowedHosts: true },
});
