import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";

export default defineConfig({
  site: "https://dandusnehith9-rgb.github.io/",
  base: "/dex-mcp-server/",
  trailingSlash: "never",
  integrations: [sitemap()],
  markdown: {
    shikiConfig: { theme: "github-dark" }
  },
  build: {
    clientAssets: "assets",
    server: "server"
  }
});
