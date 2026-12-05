import { execSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { type Plugin, build } from "esbuild";
import { DEFINES, SOURCES, abs } from "../../examples/sources.js";
import {
  BKN_SHOTS_2026,
  KC_PHI_GAMES_2024,
  NBA_LEAGUE_2026,
  NBA_LEAGUE_SQUARE_2026,
  NBA_SHOTS,
  NBA_STANDINGS,
  NFL_TEAM_EPA_2024,
  NHL_SHOTS,
  NHL_STANDINGS,
  PWHL_GOALS,
  STANDINGS,
  SUPER_BOWL_LIX_TDS,
} from "../../examples/src/data.js";
import { BKN_GAMES } from "../../packages/sdvplot/test/shots/fixture.js";
import { type ParseEndpoint, parseAll, provenance, rawText, sdvJs, sha256, trim } from "./sdvjs.js";

const NB = abs("notebooks");
const ENTRIES: Readonly<Record<string, string>> = {
  sdvplot: "@sportsdataverse/sdvplot",
  "sdvplot-plot": "@sportsdataverse/sdvplot/plot",
  sporty: "@sportsdataverse/sporty",
  "sporty-svg": "@sportsdataverse/sporty/svg",
  "sporty-plot": "@sportsdataverse/sporty/plot",
  sdvtables: "@sportsdataverse/sdvtables",
  "sdvtables-html": "@sportsdataverse/sdvtables/html",
  interact: "@sportsdataverse/sdvplot/interact",
  shots: "@sportsdataverse/sdvplot/shots",
  bins: "@sportsdataverse/sdvplot/bins",
  plotly: "@sportsdataverse/sdvplot/plotly",
  vega: "@sportsdataverse/sdvplot/vega",
  echarts: "@sportsdataverse/sdvplot/echarts",
  chartjs: "@sportsdataverse/sdvplot/chartjs",
};
/**
 * The chart libraries the "Chart libraries" page draws with, bundled from the examples workspace's own copies (the
 * versions the docs draw with; pnpm-locked, so nothing new to install): Framework would fetch an npm: import from
 * jsDelivr, which step 3 forbids. Each is its own minified module, loaded only by that page.
 */
const LIBS: Readonly<Record<string, string>> = {
  plotly: 'export { default } from "plotly.js-basic-dist-min";',
  vega: 'export { default } from "vega-embed";',
  // what the page's options use, not the full build (the docs' examples/src/draw/echarts.ts does the same)
  echarts: `import { BarChart, CustomChart, ScatterChart } from "echarts/charts";
import { GridComponent, TooltipComponent } from "echarts/components";
import { init, use } from "echarts/core";
import { SVGRenderer } from "echarts/renderers";
use([BarChart, CustomChart, ScatterChart, GridComponent, TooltipComponent, SVGRenderer]);
export { init };`,
  chartjs: 'export { Chart, registerables } from "chart.js";',
};
const libs: Plugin = {
  name: "notebook-libs",
  setup(b) {
    b.onResolve({ filter: /^lib:/ }, (a) => ({ path: a.path.slice(4), namespace: "lib" }));
    b.onLoad({ filter: /.*/, namespace: "lib" }, (a) => ({
      contents: LIBS[a.path],
      resolveDir: abs("examples"),
      loader: "js",
    }));
  },
};

// 1. The packages, bundled from source into local modules: one shared copy of sdvplot, the league shards as lazy
//    chunks. Framework keeps only the first rollup chunk of a node_modules import (framework dist/node.js:98-99),
//    which would drop those shards, so the pages import ./_sdv/*.js instead of the package names.
rmSync(join(NB, "src/_sdv"), { recursive: true, force: true });
await build({
  entryPoints: Object.fromEntries(
    Object.entries(ENTRIES).map(([out, spec]) => [out, abs(SOURCES[spec] ?? "")]),
  ),
  bundle: true,
  splitting: true,
  format: "esm",
  target: "es2022",
  outdir: join(NB, "src/_sdv"),
  tsconfig: abs("examples/tsconfig.json"),
  external: ["@observablehq/plot", "d3", "react", "react/jsx-runtime", "react-dom"],
  define: DEFINES,
  logLevel: "warning",
});
await build({
  entryPoints: Object.fromEntries(Object.keys(LIBS).map((lib) => [lib, `lib:${lib}`])),
  plugins: [libs],
  bundle: true,
  format: "esm",
  target: "es2022",
  minify: true,
  outdir: join(NB, "src/_sdv/lib"),
  define: { "process.env.NODE_ENV": '"production"' },
  logLevel: "warning",
});

// sportsdataverse-js's parser for the "Workflows with sdv-js" pages: `sportsdataverse/parsers` from npm, at the exact
// version examples/package.json pins (sdvJs refuses a range or a stale install), bundled into one minified module
// like the chart libraries above. The pages parse ESPN JSON with it, from a snapshot or a live fetch.
const CHEERIO_STUB =
  'export const load = () => { throw new Error("cheerio is not available in the notebooks bundle (KenPom HTML parsing is Node-only)"); };';
/**
 * The entry also registers KenPom's HTML parser, the only importer of cheerio (`load` from `cheerio/slim`). No page
 * parses KenPom, so cheerio and the HTML stack under it are a stub that throws on use: about 102 KB minified instead
 * of 300 KB. The metafile check below keeps the stub's importer to kenpom.js, and the size ceiling keeps another
 * HTML library from coming in some other way.
 */
const NO_CHEERIO = "no-cheerio";
const noCheerio: Plugin = {
  name: "notebook-no-cheerio",
  setup(b) {
    b.onResolve({ filter: /^cheerio(?:\/.*)?$/ }, (a) => ({ path: a.path, namespace: NO_CHEERIO }));
    b.onLoad({ filter: /.*/, namespace: NO_CHEERIO }, () => ({ contents: CHEERIO_STUB, loader: "js" }));
  },
};
const PARSERS_MAX_BYTES = 150_000;
const prov = provenance();
const parsersFile = join(NB, "src/_sdv/sdv-parsers.js");
// No `define` for Node's globals: the bundle's only uses are guarded reads (sdv-js's `globalThis.process?.emitWarning`,
// PapaParse's `typeof self`/`typeof window`), which a define cannot reach, and `process: "undefined"` would make any
// `process.env.X` throw. Browser behaviour is not proved by the Node import below, which checks the rows only.
const parsersBuild = await build({
  entryPoints: [sdvJs().entry],
  plugins: [noCheerio],
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2022",
  minify: true,
  legalComments: "eof",
  metafile: true,
  outfile: parsersFile,
  logLevel: "warning",
});
const parsersMeta = parsersBuild.metafile;
const stubImporters = Object.entries(parsersMeta.inputs)
  .filter(([, input]) => input.imports.some((i) => i.path.startsWith(`${NO_CHEERIO}:`)))
  .map(([path]) => path);
if (stubImporters.some((path) => !/(?:^|\/)dist\/parsers\/kenpom\.js$/.test(path)))
  throw new Error(
    `src/_sdv/sdv-parsers.js: cheerio is imported outside dist/parsers/kenpom.js: ${stubImporters}`,
  );
const parsersBytes = Object.values(parsersMeta.outputs).reduce((n, o) => n + o.bytes, 0);
if (parsersBytes > PARSERS_MAX_BYTES)
  throw new Error(
    `src/_sdv/sdv-parsers.js: ${parsersBytes} bytes, over the ${PARSERS_MAX_BYTES}-byte ceiling`,
  );
// the module the pages load parses every snapshot, whole and as cut for its page, to the rows provenance.json records
const bundled = (await import(pathToFileURL(parsersFile).href)) as { parseEndpoint: ParseEndpoint };
for (const s of prov.snapshots) {
  const raw = JSON.parse(rawText(s)) as Record<string, unknown>;
  for (const [what, input] of [
    ["response", raw],
    ["attachment", trim(raw, s)],
  ] as const)
    parseAll(bundled.parseEndpoint, s, input).forEach((rows, i) => {
      if (sha256(JSON.stringify(rows)) !== s.parsed[i]?.rows_sha256)
        throw new Error(
          `src/_sdv/sdv-parsers.js: ${s.name} ${what} ${s.parsed[i]?.endpoint} parses to other rows`,
        );
    });
}

// 2. Sample data the pages read with FileAttachment (real rows: spec §7; provenance in examples/src/data.ts).
// Framework stamps each attachment with its file's mtime: a fixed one (the epoch) keeps two builds byte-identical.
mkdirSync(join(NB, "src/data"), { recursive: true });
for (const [name, rows] of [
  ["standings", STANDINGS],
  ["nba_shots", NBA_SHOTS],
  ["nba_standings", NBA_STANDINGS],
  ["nhl_standings", NHL_STANDINGS],
  ["nhl_shots", NHL_SHOTS],
  ["pwhl_goals", PWHL_GOALS],
  ["nfl_epa_2024", NFL_TEAM_EPA_2024],
  ["kc_phi_games_2024", KC_PHI_GAMES_2024],
  ["super_bowl_lix_tds", SUPER_BOWL_LIX_TDS],
  ["bkn_shots_2026", BKN_SHOTS_2026],
  ["bkn_games_2026", BKN_GAMES],
  ["nba_league_2026", NBA_LEAGUE_2026],
  ["nba_league_square_2026", NBA_LEAGUE_SQUARE_2026],
] as const) {
  const file = join(NB, `src/data/${name}.json`);
  writeFileSync(file, `${JSON.stringify(rows)}\n`);
  utimesSync(file, 0, 0);
}
// The sdv-js snapshots (fixtures/sdvjs), each cut to the keys its page parses, and their provenance.
for (const [name, value] of [
  ...prov.snapshots.map((s) => [`sdvjs_${s.name}`, trim(JSON.parse(rawText(s)), s)] as const),
  ["sdvjs_provenance", prov] as const,
]) {
  const file = join(NB, `src/data/${name}.json`);
  writeFileSync(file, `${JSON.stringify(value)}\n`);
  utimesSync(file, 0, 0);
}

// 3. Build, then prove the output is hermetic and serves from /notebooks/.
rmSync(join(NB, "dist"), { recursive: true, force: true });
execSync("observable build", { cwd: NB, stdio: "inherit" });
const dist = join(NB, "dist");
if (existsSync(join(dist, "_npm")))
  throw new Error("a page pulled an npm: module from jsDelivr; import it instead");
// a bare `sportsdataverse` import would come from notebooks/node_modules: a second copy, outside the examples pin
if (
  existsSync(join(dist, "_node")) &&
  readdirSync(join(dist, "_node")).some((n) => n.startsWith("sportsdataverse@"))
)
  throw new Error(
    "a page imported sportsdataverse from notebooks/node_modules; import ./_sdv/sdv-parsers.js instead",
  );
for (const f of readdirSync(dist).filter((n) => n.endsWith(".html")))
  if (/(?:href|src)="\/_/.test(readFileSync(join(dist, f), "utf8")))
    throw new Error(`${f}: an absolute /_ asset path would break under /notebooks/`);
const shards = readdirSync(join(dist, "_import/_sdv")).filter((n) => n.startsWith("nfl-"));
if (shards.length === 0)
  throw new Error("the league shards were not copied: loadLeague would fail in the browser");
console.log(`notebooks: built into notebooks/dist (${shards.length} nfl shard chunks present)`);
