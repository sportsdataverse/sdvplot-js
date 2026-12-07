import { defineConfig } from "vitest/config";
import pkg from "./package.json" with { type: "json" };
export default defineConfig({
  define: { __SPORTY_VERSION__: JSON.stringify(pkg.version) },
  // the per-league geometry sweeps run ~5 s each under coverage, and vitest 4 fails a synchronous test past its timeout
  test: {
    include: ["test/**/*.test.ts"],
    testTimeout: 30_000,
    typecheck: { enabled: true, include: ["test/**/*.test-d.ts"] },
  },
});
