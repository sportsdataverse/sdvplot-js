// The "Workflows with sdv-js" snapshots: real ESPN responses, committed verbatim (gzipped) in fixtures/sdvjs with
// their provenance, and sportsdataverse-js's parser (`sportsdataverse/parsers` from npm) that turns them into rows.
// Shared by the snapshot script, the notebooks build and examples/test/sdvjs-snapshots.test.ts, so all three trim,
// parse and hash the same way.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { gunzipSync } from "node:zlib";
import { abs } from "../../examples/sources.js";

export const FIXTURES: string = abs("fixtures/sdvjs");

/** One parse a page runs on a snapshot: an ESPN endpoint short name and, for `summary`, the section. */
export interface Parsed {
  endpoint: string;
  section?: string;
  rows: number;
  /** sha256 of `JSON.stringify(rows)`, parsed from the WHOLE response: the trimmed copy must give the same rows. */
  rows_sha256: string;
}
export interface Snapshot {
  name: string;
  /** The notebook that reads it (notebooks/src/<page>.md). */
  page: string;
  url: string;
  /** The sportsdataverse-js call that makes the same request. */
  sdv_js: string;
  captured_at: string;
  /** Size and sha256 of the response body as served (the gunzipped fixture). */
  bytes: number;
  sha256: string;
  file: string;
  /** Top-level keys the page attachment keeps. */
  keep: string[];
  /** Drop every `links` array below them too (a game log's per-game link lists are most of its bytes). */
  cut_links?: boolean;
  parsed: Parsed[];
}
export interface Provenance {
  snapshots: Snapshot[];
}

export const sha256 = (data: string | Uint8Array): string => createHash("sha256").update(data).digest("hex");

export const provenance = (): Provenance =>
  JSON.parse(readFileSync(join(FIXTURES, "provenance.json"), "utf8")) as Provenance;

/** The response body exactly as served. */
export const rawText = (s: Snapshot): string =>
  gunzipSync(readFileSync(join(FIXTURES, s.file))).toString("utf8");

/**
 * What a page reads: the top-level keys in `keep`, and with `cut_links` no `links` array anywhere below them. The
 * snapshot script and the test check that the parsed rows are unchanged by the cut.
 */
export function trim(
  raw: Record<string, unknown>,
  { keep, cut_links }: Pick<Snapshot, "keep" | "cut_links">,
): Record<string, unknown> {
  const drop = (v: unknown): unknown =>
    Array.isArray(v)
      ? v.map(drop)
      : v !== null && typeof v === "object"
        ? Object.fromEntries(
            Object.entries(v as Record<string, unknown>)
              .filter(([k]) => !(cut_links && k === "links"))
              .map(([k, x]) => [k, drop(x)]),
          )
        : v;
  return Object.fromEntries(keep.filter((k) => k in raw).map((k) => [k, cut_links ? drop(raw[k]) : raw[k]]));
}

/**
 * sportsdataverse-js as the examples workspace pins it: an exact version in examples/package.json, pnpm-locked. The
 * notebooks keep no copy of their own (their package.json is installed with npm, outside the pnpm workspace): the
 * build bundles `sportsdataverse/parsers` from this install and the tests import the same file, so there is one copy
 * and one pin. Throws on a version range, or on an install that is not the pinned version; `version` is the installed
 * one, read from its package.json.
 */
export function sdvJs(): { version: string; entry: string } {
  const examples = JSON.parse(readFileSync(abs("examples/package.json"), "utf8")) as {
    devDependencies?: Record<string, string>;
  };
  // reads devDependencies only: examples pins sportsdataverse there (moving it to dependencies means updating this)
  const pin = examples.devDependencies?.sportsdataverse;
  if (pin === undefined || !/^\d+\.\d+\.\d+$/.test(pin))
    throw new Error(`examples/package.json must pin sportsdataverse to an exact version, not ${String(pin)}`);
  // pnpm's default isolated layout (no hoisting, no .npmrc in this repo): each workspace links its direct dependencies
  // into its own node_modules, so the examples copy is at examples/node_modules/sportsdataverse
  const dir = abs("examples/node_modules/sportsdataverse");
  const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as {
    version: string;
    exports?: Record<string, { import?: string }>;
  };
  if (pkg.version !== pin)
    throw new Error(
      `examples/node_modules has sportsdataverse ${pkg.version}, examples/package.json pins ${pin}: pnpm install`,
    );
  const entry = pkg.exports?.["./parsers"]?.import;
  if (entry === undefined) throw new Error(`sportsdataverse ${pin} has no "./parsers" import export`);
  return { version: pkg.version, entry: join(dir, entry) };
}

export type ParseEndpoint = (kind: "espn", key: string, raw: unknown, section?: string) => unknown;
/** `parseEndpoint` from the pinned `sportsdataverse/parsers` (see {@link sdvJs}). */
export async function parser(): Promise<ParseEndpoint> {
  const mod = (await import(pathToFileURL(sdvJs().entry).href)) as { parseEndpoint: ParseEndpoint };
  return mod.parseEndpoint;
}

/** Each of the snapshot's parses, run on `raw`. */
export const parseAll = (parse: ParseEndpoint, s: Pick<Snapshot, "parsed">, raw: unknown): unknown[] =>
  s.parsed.map((p) => parse("espn", p.endpoint, raw, p.section));
