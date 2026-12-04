import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Run from the repo root: npm run dev:ossuarium
export default defineConfig({
  plugins: [react()],
  cacheDir: `${(globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.HOME ?? "."}/.cache/ossuarium-flow-vite`,
  server: { host: "127.0.0.1", port: 5190, fs: { allow: ["../.."] } },
  // Build output stays out of the repo and out of /tmp.
  build: { outDir: `${(globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.HOME ?? "."}/.cache/ossuarium-flow-dist`, emptyOutDir: true },
});
