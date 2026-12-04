import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The repo has no @types/node, so the file path comes from a URL; decodeURIComponent turns %20 back into spaces.
const root = (p: string) => decodeURIComponent(new URL(`../../${p}`, import.meta.url).pathname);

// Run from the repo root: npm run dev:site (vite apps/site) or npm run build:app-site (vite build apps/site).
// The aliases match tsconfig.json "paths", so the site imports the engine the way a pack author would.
export default defineConfig({
  base: "./",
  plugins: [react()],
  resolve: {
    alias: [
      { find: /^skeleton-key\/ui$/, replacement: root("ui/index.ts") },
      { find: /^skeleton-key$/, replacement: root("core/index.ts") },
    ],
  },
  server: { host: "localhost", port: 5176, fs: { allow: ["../.."] } },
  preview: { host: "localhost", port: 4176 },
  build: { modulePreload: { polyfill: false } },
});
