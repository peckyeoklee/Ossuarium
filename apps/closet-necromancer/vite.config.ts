import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Run from the repo root: npm run dev:costume (or npx vite apps/closet-necromancer).
// The app holds no key. Reading your own photo goes through the local reader proxy (npm run reader:server, 127.0.0.1:8787).
export default defineConfig({
  base: "./",
  plugins: [react()],
  server: { host: "localhost", port: 5174, fs: { allow: ["../.."] } },
  preview: { host: "localhost", port: 4174 },
});
