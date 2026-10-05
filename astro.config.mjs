import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://www.alanyao.com",
  build: {
    // Two small pages: the CSS travels with the HTML instead of costing a second request.
    inlineStylesheets: "always",
  },
});
