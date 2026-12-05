/**
 * The `SDVJS_*` rows of examples/src/data.ts: what sportsdataverse-js's ESPN parsers return for the responses in
 * fixtures/sdvjs, trimmed to the columns the "Data from sportsdataverse-js" guide draws. examples/test/sdvjs-data.test.ts
 * checks data.ts against these functions; `npx tsx scripts/sdvjs-rows.ts --write` (from examples/; `--check` exits 1 if data.ts is stale) rewrites the three arrays
 * in data.ts after the snapshots change (notebooks/scripts/snapshot-sdvjs.ts), one row per line.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { parser, provenance, rawText } from "../../notebooks/scripts/sdvjs.js";
import { abs } from "../sources.js";
import type { SdvjsBoxRow, SdvjsShot, SdvjsStanding } from "../src/data.js";

type Row = Record<string, unknown>;
export const SUMMARY = "summary_nba_401585607";
export const STANDINGS = "standings_nba_2025";

/** The parser's rows for one snapshot (`sportsdataverse/parsers` at the version examples/package.json pins). */
export async function parsed(snapshot: string, endpoint: string, section?: string): Promise<Row[]> {
  const parse = await parser();
  const s = provenance().snapshots.find((x) => x.name === snapshot);
  if (!s) throw new Error(`no snapshot ${snapshot}`);
  return parse("espn", endpoint, JSON.parse(rawText(s)), section) as Row[];
}

/** An ESPN id as the parser returns it: a decimal string, passed through unchanged (never cast). */
function id(v: unknown, what: string): string {
  if (typeof v !== "string" || !/^\d+$/.test(v))
    throw new Error(`${what} is not a decimal string: ${String(v)}`);
  return v;
}

export async function standingsRows(): Promise<SdvjsStanding[]> {
  return (await parsed(STANDINGS, "standings")).map((r) => ({
    team_id: id(r.team_id, "team_id"),
    abbreviation: r.team_abbreviation as string,
    conference: r.group_abbreviation as string,
    wins: r.wins as number,
    losses: r.losses as number,
    avg_points_for: r.avg_points_for as number,
    avg_points_against: r.avg_points_against as number,
  }));
}

export async function boxRows(): Promise<SdvjsBoxRow[]> {
  return (await parsed(SUMMARY, "summary", "boxscore_player"))
    .filter((r) => !r.did_not_play)
    .map((r) => ({
      team_id: id(r.team_id, "team_id"),
      team: r.team_abbreviation as string,
      athlete_id: id(r.athlete_id, "athlete_id"),
      player: r.athlete_display_name as string,
      starter: r.starter === true,
      minutes: Number(r.minutes),
      points: Number(r.points),
      rebounds: Number(r.rebounds),
      assists: Number(r.assists),
    }))
    .sort((a, b) => a.team_id.localeCompare(b.team_id) || b.points - a.points);
}

/** The plays that are a located field-goal attempt (a shooting play with a coordinate, not a free throw). */
export async function locatedPlays(): Promise<Row[]> {
  return (await parsed(SUMMARY, "summary", "plays")).filter(
    (p) =>
      p.shooting_play &&
      Number(p.coordinate_x) > -100 &&
      Number(p.coordinate_y) > -100 &&
      !/free throw/i.test(String(p.type_text)),
  );
}

export async function shotRows(): Promise<SdvjsShot[]> {
  return (await locatedPlays()).map((p) => {
    const x = (Number(p.coordinate_x) - 25) * 10;
    const y = (Number(p.coordinate_y) - 1) * 10;
    return {
      team_id: id(p.team_id, "team_id"),
      x_legacy: x,
      y_legacy: y,
      shot_distance: Math.round(Math.hypot(x, y) / 10),
      shot_value: p.points_attempted as number,
      shot_result: p.scoring_play ? "Made" : "Missed",
    };
  });
}

const lines = (rows: readonly object[]): string =>
  rows
    .map(
      (r) =>
        `  ${JSON.stringify(r)
          .replace(/"(\w+)":/g, "$1: ")
          .replace(/,(?=\w)/g, ", ")
          .replace(/^\{/, "{ ")
          .replace(/\}$/, " }")},`,
    )
    .join("\n");

/** Replace the body of `export const <name> ... = [ ... ];` in data.ts. */
function splice(src: string, name: string, rows: readonly object[]): string {
  const head = new RegExp(String.raw`(export const ${name}: [^=]+= \[\n)[\s\S]*?(\n\];)`);
  if (!head.test(src)) throw new Error(`no ${name} in data.ts`);
  return src.replace(head, (_m, a: string, b: string) => `${a}${lines(rows)}${b}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = abs("examples/src/data.ts");
  let src = readFileSync(file, "utf8");
  src = splice(src, "SDVJS_NBA_STANDINGS_2025", await standingsRows());
  src = splice(src, "SDVJS_NBA_BOX_401585607", await boxRows());
  src = splice(src, "SDVJS_NBA_SHOTS_401585607", await shotRows());
  if (process.argv.includes("--write")) writeFileSync(file, src);
  else if (process.argv.includes("--check")) {
    if (src !== readFileSync(file, "utf8")) {
      process.stderr.write("examples/src/data.ts is stale: run npx tsx scripts/sdvjs-rows.ts --write\n");
      process.exit(1);
    }
  } else process.stdout.write("pass --write to rewrite examples/src/data.ts, or --check to verify it\n");
}
