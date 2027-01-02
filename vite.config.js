import { defineConfig } from "vite";
import { resolve } from "node:path";

export default defineConfig({
  build: {
    target: "esnext",
    rollupOptions: {
      input: {
        main: resolve(process.cwd(), "index.html"),
        pricing: resolve(process.cwd(), "pricing.html"),
      },
    },
  },
  server: { host: "0.0.0.0" },
  preview: { host: "0.0.0.0" }
});
