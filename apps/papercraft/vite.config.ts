import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Run from the repo root: npm run dev:papercraft (vite apps/papercraft)
export default defineConfig({
  base: "./",
  plugins: [react()],
  server: { host: "localhost", fs: { allow: ["../.."] } },
  build: { modulePreload: { polyfill: false } },
});
