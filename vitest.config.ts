import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["{core,ui,server,packs,apps,mcp,evals}/**/*.test.{ts,tsx}"],
    environment: "node",
    // The repo has no tests yet; keep `npm test` green until engine-core task 1 adds them.
    passWithNoTests: true,
  },
});
