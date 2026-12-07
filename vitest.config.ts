import { defineConfig } from "vitest/config";

// Root config: the test projects, plus coverage, which is global across projects so it lives here; CI runs
// `pnpm test:coverage` and uploads coverage/lcov.info to Codecov.
export default defineConfig({
  test: {
    projects: [
      "packages/*/vitest.config.ts",
      "packages/sdvplot/vitest.svelte.config.ts",
      "tools/vitest.config.ts",
      "examples/vitest.config.ts",
    ],
    coverage: {
      provider: "v8",
      reporter: ["text-summary", "lcov"],
      include: ["packages/*/src/**"],
      // the generated index shards (build:index) are data: loading them all would count as covered code
      exclude: ["packages/sdvplot/src/data/**"],
    },
  },
});
