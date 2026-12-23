// @ts-check
import { defineConfig } from "astro/config";
import categoryEditor from "./tools/category-editor.mjs";

export default defineConfig({
  site: "https://rebeccaceccatelli.github.io",
  trailingSlash: "always",
  integrations: [categoryEditor()], // dev server only
  prefetch: { prefetchAll: true },
});
