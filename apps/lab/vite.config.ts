import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Run from the repo root: npm run lab
export default defineConfig({
  plugins: [react()],
  server: { host: "127.0.0.1", port: 5180, fs: { allow: ["../.."] } },
  // Build output stays out of the repo and out of /tmp.
  build: { outDir: `${(globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.HOME ?? "."}/.cache/skeleton-lab-dist`, emptyOutDir: true },
});
