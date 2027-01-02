import { defineConfig } from "vite";
import { resolve } from "node:path";
import { copyFileSync, mkdirSync } from "node:fs";

// /templates and /templates/success are served as directory index files, the
// same way /pricing and /welcome are.
function templatesDirectoryPages() {
  let outDir = "dist";
  return {
    name: "templates-directory-pages",
    closeBundle() {
      const out = resolve(process.cwd(), outDir);
      mkdirSync(resolve(out, "templates/success"), { recursive: true });
      mkdirSync(resolve(out, "templates/download"), { recursive: true });
      copyFileSync(resolve(out, "templates.html"), resolve(out, "templates/index.html"));
      copyFileSync(resolve(out, "templates-success.html"), resolve(out, "templates/success/index.html"));
      copyFileSync(resolve(out, "templates-download.html"), resolve(out, "templates/download/index.html"));
    },
    configResolved(config) { outDir = config.build.outDir; },
  };
}

export default defineConfig({
  plugins: [templatesDirectoryPages()],
  build: {
    target: "esnext",
    rollupOptions: {
      input: {
        main: resolve(process.cwd(), "index.html"),
        pricing: resolve(process.cwd(), "pricing.html"),
        templates: resolve(process.cwd(), "templates.html"),
        templatesSuccess: resolve(process.cwd(), "templates-success.html"),
        templatesDownload: resolve(process.cwd(), "templates-download.html"),
      },
    },
  },
  server: { host: "0.0.0.0" },
  preview: { host: "0.0.0.0" }
});
