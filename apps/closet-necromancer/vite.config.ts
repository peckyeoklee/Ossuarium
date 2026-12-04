import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Run from the repo root: npm run dev:costume (or npx vite apps/closet-necromancer).
// The app holds no key. Your own photo is read by /api/read (Vercel), the local reader proxy on localhost
// (npm run reader:server) or a key the visitor pastes; see src/readerClient.ts.
export default defineConfig({
  base: "./",
  plugins: [react()],
  server: { host: "localhost", port: 5174, fs: { allow: ["../.."] } },
  preview: { host: "localhost", port: 4174 },
});
