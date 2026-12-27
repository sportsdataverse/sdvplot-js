/** What the spec adapters (Plotly, Vega-Lite, ECharts) share: image sources, aspect ratios, row access, team colours. */
import type { FaceOptions } from "./_face.js";
import { teamColorsSync } from "./colors.js";
import { hex6 } from "./contrast.js";
import { DownloadError, InputError } from "./errors.js";
import { type EspnHeadshotLeague, HEADSHOT_ASPECT } from "./headshots.js";
import { type Kind, type PlaceOptions, type Placement, placeSync as place } from "./placement.js";
import { type Value, resolveSync } from "./resolve.js";
import { teamPalette } from "./team-palette.js";
import type { IdSystem, League, MarkType, SeasonInput, Variant, Which } from "./types.js";

export type { Placement } from "./placement.js";
export { checkAlpha, checkHeight, placeSync as place } from "./placement.js";

/** What the module-level test hooks return. Positional on purpose (cheap to assert); the contract shim in test/adapters.contract.test.ts converts. */
export type DrawnMark = readonly [id: string, x: unknown, y: unknown, height: number, url: string];
export type DrawnAxisMark = readonly [id: string, index: number, height: number];

export type Row = Record<string, unknown>;
/** Options of `withLogos` / `withWordmarks` (each adapter adds its own subplot options). */
export interface MarkOptions {
  /** Name of the row column holding each mark's x position. */
  x: string;
  /** Name of the row column holding each mark's y position. */
  y: string;
  /** Name of the row column holding the team (abbreviation, name or id; see `idSystem`). */
  team: string;
  /** The league the teams (or players) belong to, e.g. "nfl". */
  league: League;
  /** A season (number or string) for every row, or the name of a row column holding each row's season. */
  season?: SeasonInput;
  /** Mark height as a fraction of the plot area's height, in (0, 1]. Default 0.1. */
  height?: number;
  /** Opacity in [0, 1]. Default 1. */
  alpha?: number;
  /** Logo variant, e.g. "dark". Default "default". */
  variant?: Variant;
  /** How the `team` values are read. Default "auto". */
  idSystem?: IdSystem;
  /** url → data URI map from `embedSources`, to inline the images. */
  embed?: ReadonlyMap<string, string>;
}
/** Options of `withHeadshots`. */
export interface HeadshotOptions extends FaceOptions {
  /** Name of the row column holding each headshot's x position. */
  x: string;
  /** Name of the row column holding each headshot's y position. */
  y: string;
  /** Name of the row column holding the player id. */
  player: string;
  /** The league the players belong to, e.g. "nfl": one of `ESPN_HEADSHOT_LEAGUES`. */
  league: League | EspnHeadshotLeague;
  /** Headshot height as a fraction of the plot area's height, in (0, 1]. Default 0.1. */
  height?: number;
  /** Opacity in [0, 1]. Default 1. */
  alpha?: number;
  /** What the `player` ids are: ESPN athlete ids, or nflverse gsis ids (needs `loadGsis()` first). Default "espn". */
  idSystem?: "espn" | "gsis";
  /** url → data URI map from `embedSources`, to inline the images. */
  embed?: ReadonlyMap<string, string>;
}
/** Options of `withAxisLogos`: the categories of the axis are the teams. */
export interface AxisOptions {
  /** The league the teams (or players) belong to, e.g. "nfl". */
  league: League;
  /** The season the axis' teams are resolved for. */
  season?: SeasonInput;
  /** Image height as a fraction of the plot area's height, in (0, 1]. Default 0.1. */
  height?: number;
  /** Logo variant, e.g. "dark". Default "default". */
  variant?: Variant;
  /** "logo" (default) or "wordmark". */
  markType?: MarkType;
  /** How the axis categories are read. Default "auto". */
  idSystem?: IdSystem;
  /** url → data URI map from `embedSources`, to inline the images. */
  embed?: ReadonlyMap<string, string>;
}

export function aspect(p: Placement): number {
  return p.aspect ?? HEADSHOT_ASPECT;
}

export function axisLetter(axis: string): "x" | "y" {
  if (axis !== "x" && axis !== "y")
    throw new InputError(`axis must be "x" or "y", got ${JSON.stringify(axis)}`);
  return axis;
}

// encodeURI keeps the URL punctuation Python's SAFE_URL keeps (-._~:/?#[]@!$&()*+,;=%) and escapes the rest, so an
// unvalidated URL still cannot close an attribute the adapter writes it into. `%` is re-escaped only when it does not
// already start a %XX escape.
export function imageSource(p: Placement, embed?: ReadonlyMap<string, string>): string {
  if (p.url.startsWith("data:")) return p.url; // a round headshot, already one picture
  return embed?.get(p.url) ?? encodeURI(p.url).replace(/%25([0-9A-Fa-f]{2})/g, "%$1");
}
export function imageSources(ps: readonly Placement[], embed?: ReadonlyMap<string, string>): string[] {
  return ps.map((p) => imageSource(p, embed));
}

/** Data URIs for each distinct url, fetched once each. The one async helper of the adapters: call it, then pass the map as `embed`. */
export async function embedSources(
  urls: Iterable<string>,
  fetchFn: typeof fetch = fetch,
): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  for (const url of new Set(urls)) {
    const res = await fetchFn(url);
    if (!res.ok) throw new DownloadError(`embed: ${url} answered ${res.status}`, url, res.status);
    // `||`: an empty content-type header falls back to the inferred type too
    const mime =
      res.headers.get("content-type")?.split(";")[0]?.trim() ||
      (url.toLowerCase().endsWith(".svg") ? "image/svg+xml" : "application/octet-stream");
    const bytes = new Uint8Array(await res.arrayBuffer());
    let bin = "";
    for (const b of bytes) bin += String.fromCharCode(b);
    out.set(url, `data:${mime};base64,${btoa(bin)}`);
  }
  return out;
}

// Cells are typed Value for placeSync; a Date (temporal x) or any other cell passes through it untouched.
export function column(rows: readonly Row[], name: string, what: string): Value[] {
  if (rows.length > 0 && !rows.some((r) => name in r))
    throw new InputError(`${what} column ${JSON.stringify(name)} is not in rows`);
  return rows.map((r) => r[name] as Value);
}

export function seasons(
  rows: readonly Row[],
  season: MarkOptions["season"],
): readonly SeasonInput[] | SeasonInput {
  if (typeof season === "string" && rows.some((r) => season in r))
    return rows.map((r) => r[season] as SeasonInput);
  return season as SeasonInput;
}

/** placeSync over row columns (x, y, team or player, season value or column), leaving out options the caller left out. */
export function markPlacements(
  rows: readonly Row[],
  kind: Kind,
  o: MarkOptions | HeadshotOptions,
): Placement[] {
  const xs = column(rows, o.x, "x");
  const ys = column(rows, o.y, "y");
  if (kind === "headshot") {
    const h = o as HeadshotOptions;
    return place(xs, ys, column(rows, h.player, "player"), {
      league: h.league,
      kind,
      idSystem: h.idSystem ?? "espn",
    });
  }
  const m = o as MarkOptions;
  const po: PlaceOptions = { league: m.league, kind };
  if (m.season !== undefined) po.season = seasons(rows, m.season);
  if (m.variant !== undefined) po.variant = m.variant;
  if (m.idSystem !== undefined) po.idSystem = m.idSystem;
  return place(xs, ys, column(rows, m.team, "team"), po);
}
/** placeSync over a category axis: label i sits at index i along `letter` and 0 across, so `p.x`/`p.y` is its tick index. */
export function axisPlacements(labels: readonly string[], letter: "x" | "y", o: AxisOptions): Placement[] {
  const index = labels.map((_, i) => i);
  const across = labels.map(() => 0);
  const po: PlaceOptions = { league: o.league, kind: o.markType ?? "logo" };
  if (o.season !== undefined) po.season = o.season;
  if (o.variant !== undefined) po.variant = o.variant;
  if (o.idSystem !== undefined) po.idSystem = o.idSystem;
  return place(letter === "x" ? index : across, letter === "x" ? across : index, labels, po);
}

export function colorList(
  league: League,
  teams: readonly unknown[],
  o: { which?: "primary" | "secondary"; season?: SeasonInput; idSystem?: IdSystem } = {},
): (string | null)[] {
  return teamColorsSync(league, teams as readonly Value[], o).map((c) => c ?? null);
}

/**
 * The shared team palette behind every adapter's `teamColorPalette`: one colour per entry of `teams`, in order. Each
 * value is resolved to its team (one warning for the values that do not resolve) and takes that team's `which`
 * colour, else its other colour, else `fallback`. With `background`, the colours are the shared palette
 * (`teamPalette`: 3:1 against it, ΔE 20 apart) over the distinct resolved teams in order of first appearance, so
 * aliases of one team ("KC", 12, "Kansas City Chiefs") share one colour, and a value that does not resolve takes
 * `fallback` with no palette slot, so it never moves a real team's colour. Python's `perspective._palette` and
 * `pydeck._end_colors`.
 */
export function colorPalette(
  league: League,
  teams: readonly unknown[],
  o: {
    which?: Which;
    season?: SeasonInput;
    idSystem?: IdSystem;
    fallback?: string;
    background?: string;
    /** Throw UnresolvedTeamError for a value that does not resolve, instead of warning. Default false. */
    strict?: boolean;
  } = {},
): string[] {
  const fallback = o.fallback ?? "#808080";
  const season = o.season === undefined ? {} : { season: o.season };
  const ids = resolveSync(teams as readonly Value[], league, {
    ...season,
    ...(o.idSystem === undefined ? {} : { idSystem: o.idSystem }),
    ...(o.strict === undefined ? {} : { strict: o.strict }),
  });
  const known = [...new Set(ids.filter((id) => id !== undefined))];
  const which = o.which ?? "primary";
  const co = { ...season, idSystem: "team_id" as const };
  const main = colorList(league, known, { ...co, which });
  const other = colorList(league, known, { ...co, which: which === "primary" ? "secondary" : "primary" });
  const colors = main.map((c, i) => c ?? other[i] ?? fallback);
  const bg = o.background === undefined ? undefined : hex6(o.background);
  const palette =
    bg === undefined
      ? colors
      : teamPalette(
          colors.map((c) => hex6(c, { dropAlpha: true })),
          other,
          bg,
          known,
        );
  const byId = new Map(known.map((id, j) => [id, palette[j]!]));
  return ids.map((id) => (id === undefined ? fallback : byId.get(id)!));
}
