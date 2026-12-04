import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Run from the repo root: npm run ui:preview (vite ui/preview) or npm run ui:build (vite build ui/preview).
export default defineConfig({
  base: "./",
  plugins: [react()],
  server: { host: "localhost", port: 5180, fs: { allow: ["../.."] } },
  preview: { host: "localhost", port: 4180 },
  build: { modulePreload: { polyfill: false } },
});
