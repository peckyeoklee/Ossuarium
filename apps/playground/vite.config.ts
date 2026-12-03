import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Run from the repo root: npx vite apps/playground
export default defineConfig({
  plugins: [react()],
  server: { host: "localhost", fs: { allow: ["../.."] } },
});
