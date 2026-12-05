import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * The repository root (this file is `examples/sources.ts`). Not `new URL("../", import.meta.url)`: under the jsdom
 * test environment the global URL resolves relative paths against http://localhost:3000.
 */
export const ROOT: string = join(dirname(fileURLToPath(import.meta.url)), "..");
export const abs = (p: string): string => join(ROOT, p);

/**
 * Every specifier an example may import, mapped to its SOURCE file. Examples, the gate and the docs bundle all
 * run package source, never `dist/`. A phase that adds a package subpath adds its row here (test/sources.test.ts
 * fails until it does) and the same row to tsconfig.json `paths`.
 */
export const SOURCES: Readonly<Record<string, string>> = {
  "@sportsdataverse/sdvplot": "packages/sdvplot/src/index.ts",
  "@sportsdataverse/sdvplot/plot": "packages/sdvplot/src/plot/index.ts",
  "@sportsdataverse/sdvplot/d3": "packages/sdvplot/src/d3/index.ts",
  "@sportsdataverse/sdvplot/bins": "packages/sdvplot/src/bins/index.ts",
  "@sportsdataverse/sdvplot/shots": "packages/sdvplot/src/shots/index.ts",
  "@sportsdataverse/sdvplot/react": "packages/sdvplot/src/react/index.tsx",
  "@sportsdataverse/sdvplot/testing": "packages/sdvplot/src/testing/index.ts",
  "@sportsdataverse/sdvplot/chartjs": "packages/sdvplot/src/chartjs.ts",
  "@sportsdataverse/sdvplot/chartjs/surface": "packages/sdvplot/src/chartjs-surface.ts",
  "@sportsdataverse/sdvplot/plotly": "packages/sdvplot/src/plotly.ts",
  "@sportsdataverse/sdvplot/vega": "packages/sdvplot/src/vega.ts",
  "@sportsdataverse/sdvplot/echarts": "packages/sdvplot/src/echarts.ts",
  "@sportsdataverse/sdvplot/recharts": "packages/sdvplot/src/recharts.ts",
  "@sportsdataverse/sdvplot/visx": "packages/sdvplot/src/visx.ts",
  "@sportsdataverse/sdvplot/shadcn": "packages/sdvplot/src/shadcn.ts",
  "@sportsdataverse/sdvplot/mui": "packages/sdvplot/src/mui.ts",
  "@sportsdataverse/sdvplot/tanstack": "packages/sdvplot/src/tanstack.ts",
  "@sportsdataverse/sdvplot/maplibre": "packages/sdvplot/src/maplibre.ts",
  "@sportsdataverse/sdvplot/unovis": "packages/sdvplot/src/unovis.ts",
  "@sportsdataverse/sdvplot/perspective": "packages/sdvplot/src/perspective.ts",
  "@sportsdataverse/sdvplot/uplot": "packages/sdvplot/src/uplot.ts",
  "@sportsdataverse/sdvplot/svelte": "packages/sdvplot/src/svelte/index.ts",
  "@sportsdataverse/sdvplot/nivo": "packages/sdvplot/src/nivo.ts",
  "@sportsdataverse/sdvplot/victory": "packages/sdvplot/src/victory.ts",
  "@sportsdataverse/sdvplot/deckgl": "packages/sdvplot/src/deckgl.ts",
  "@sportsdataverse/sdvplot/cytoscape": "packages/sdvplot/src/cytoscape.ts",
  "@sportsdataverse/sdvplot/three": "packages/sdvplot/src/three/index.ts",
  "@sportsdataverse/sdvplot/lightweight-charts": "packages/sdvplot/src/lightweight-charts.ts",
  "@sportsdataverse/sdvplot/g2": "packages/sdvplot/src/g2.ts",
  "@sportsdataverse/sdvplot/export": "packages/sdvplot/src/export/index.ts",
  "@sportsdataverse/sdvplot/interact": "packages/sdvplot/src/interact/index.ts",
  "@sportsdataverse/sporty": "packages/sporty/src/index.ts",
  "@sportsdataverse/sporty/svg": "packages/sporty/src/svg.ts",
  "@sportsdataverse/sporty/specs": "packages/sporty/src/specs/index.ts",
  "@sportsdataverse/sporty/plot": "packages/sporty/src/plot.ts",
  "@sportsdataverse/sporty/canvas": "packages/sporty/src/canvas.ts",
  "@sportsdataverse/sporty/d3": "packages/sporty/src/d3.ts",
  "@sportsdataverse/sdvtables": "packages/sdvtables/src/index.ts",
  "@sportsdataverse/sdvtables/html": "packages/sdvtables/src/html/index.ts",
  "@sportsdataverse/sdvtables/react": "packages/sdvtables/src/react/index.tsx",
  "@sportsdataverse/sdvtables/mui": "packages/sdvtables/src/mui.ts",
  "@sportsdataverse/sdvtables/aggrid": "packages/sdvtables/src/aggrid.ts",
  "@sportsdataverse/sdvtables/tanstack-table": "packages/sdvtables/src/tanstack-table.ts",
  "@sportsdataverse/sdvtables/export": "packages/sdvtables/src/export/index.ts",
  "@sportsdataverse/examples/data": "examples/src/data.ts",
};

const version = (pkg: string): string =>
  JSON.parse(readFileSync(abs(`packages/${pkg}/package.json`), "utf8")).version;
/** The build-time constants each package's source reads (tsup/vitest `define` in the packages). */
export const DEFINES: Readonly<Record<string, string>> = {
  __SDVPLOT_VERSION__: JSON.stringify(version("sdvplot")),
  __SPORTY_VERSION__: JSON.stringify(version("sporty")),
  __SDVTABLES_VERSION__: JSON.stringify(version("sdvtables")),
};

/**
 * vite/vitest aliases, anchored: a prefix alias for "@sportsdataverse/sdvplot" would swallow ".../plot". The
 * specifiers hold no RegExp metacharacters.
 */
export const ALIASES: { find: RegExp; replacement: string }[] = Object.entries(SOURCES).map(
  ([spec, file]) => ({ find: new RegExp(`^${spec}$`), replacement: abs(file) }),
);
