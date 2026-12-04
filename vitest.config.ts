import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["{core,ui,server,packs,apps,mcp,evals}/**/*.test.{ts,tsx}"],
    environment: "node",
    passWithNoTests: true,
    // The conformance-law tests run hundreds of fast-check cases; alone they take about 4 s, but under the full
    // parallel suite one can pass vitest's 5 s default and fail at random. 30 s removes that flake.
    testTimeout: 30_000,
  },
});
