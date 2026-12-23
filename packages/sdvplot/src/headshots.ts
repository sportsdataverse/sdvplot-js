import { InputError } from "./errors.js";
import { normValue } from "./normalize.js";
import type { Value } from "./resolve.js";
import type { HeadshotIdSystem } from "./types.js";

/**
 * Port of `_headshots.ESPN_HEADSHOT_LEAGUES`, less `soccer`: `passNetwork` (`/cytoscape`) reads any id as an ESPN athlete
 * id where the league has headshots, and soccer pass data (StatsBomb, Opta) carries its provider's own ids.
 */
export const ESPN_HEADSHOT_LEAGUES = {
  nfl: "nfl",
  nba: "nba",
  wnba: "wnba",
  mlb: "mlb",
  nhl: "nhl",
  cfb: "college-football",
  mbb: "mens-college-basketball",
  wbb: "womens-college-basketball",
  // ESPN files G League photos under nba/ (nba-development/ 404s): the two share one ESPN id space
  nbagl: "nba",
  // individual sports: athletes at ESPN but no teams, so the index has none of them but f1. ESPN files every racing
  // series (F1, NASCAR, IndyCar) under rpm/, in one id space
  golf: "golf",
  tennis: "tennis",
  mma: "mma",
  racing: "rpm",
  f1: "rpm",
} as const;
/** Leagues with ESPN headshots (gsis ids are nfl-only, and nfl is one of these). */
export type EspnHeadshotLeague = keyof typeof ESPN_HEADSHOT_LEAGUES;

/** Width / height of a headshot image box (the ESPN combiner crop). */
export const HEADSHOT_ASPECT: number = 600 / 436;

// League-id CDN builders, ported from sdvplotR `league_headshot_url`.
export function nbaHeadshotUrl(id: string | number): string {
  return `https://cdn.nba.com/headshots/nba/latest/260x190/${id}.png`;
}
export function wnbaHeadshotUrl(id: string | number): string {
  return `https://cdn.wnba.com/headshots/wnba/latest/260x190/${id}.png`;
}
export function mlbHeadshotUrl(id: string | number): string {
  return `https://img.mlbstatic.com/mlb-photos/image/upload/d_people:generic:headshot:67:current.png/w_213,q_auto:best/v1/people/${id}/headshot/67/current.png`;
}
export function nhlHeadshotUrl(id: string | number): string {
  return `https://assets.nhle.com/mugs/nhl/latest/${id}.png`;
}

function espn(id: string, league: string): string | undefined {
  if (!/^\d+$/.test(id)) return undefined;
  return `https://a.espncdn.com/combiner/i?img=/i/headshots/${ESPN_HEADSHOT_LEAGUES[league as EspnHeadshotLeague]}/players/full/${id}.png`;
}

type GsisRow = { espn_id: string | null; headshot: string | null };
let gsis: Readonly<Record<string, GsisRow>> | undefined;
let gsisPending: Promise<void> | undefined;
/** Loads the bundled nflverse gsis map (its own ~3 MB chunk, imported only on demand); required before `headshotUrl(…, { idSystem: "gsis" })`. Nothing is downloaded. */
export async function loadGsis(): Promise<void> {
  if (gsis) return;
  gsisPending ??= import("./data/nfl_gsis.js").then(
    (m) => {
      gsis = m.NFL_GSIS;
    },
    (e: unknown) => {
      gsisPending = undefined;
      throw e;
    },
  );
  return gsisPending;
}

/**
 * Sync port of `_headshots.headshot_url`. ESPN ids need no data; gsis ids need `await loadGsis()` (or `preloadAll()`)
 * first.
 *
 * @example
 * ```ts
 * import { headshotUrl } from "@sportsdataverse/sdvplot";
 *
 * headshotUrl("3139477", "nfl"); // Patrick Mahomes, by ESPN athlete id
 * ```
 */
export function headshotUrl(
  playerId: Value,
  league: EspnHeadshotLeague,
  { idSystem = "espn" }: { idSystem?: HeadshotIdSystem } = {},
): string | undefined {
  if (idSystem === "espn" && !Object.hasOwn(ESPN_HEADSHOT_LEAGUES, league))
    throw new InputError(
      `no ESPN headshots for league ${JSON.stringify(league)}; supported: ${Object.keys(ESPN_HEADSHOT_LEAGUES).sort().join(", ")}`,
    );
  if (idSystem !== "espn" && !(idSystem === "gsis" && league === "nfl"))
    throw new InputError(
      `idSystem must be 'espn' (any league) or 'gsis' (nfl), got ${JSON.stringify(idSystem)} for ${JSON.stringify(league)}`,
    );
  if (idSystem === "gsis" && !gsis)
    throw new InputError(
      'the gsis map is not loaded; await loadGsis() (or preloadAll()) before headshotUrl(…, { idSystem: "gsis" })',
    );
  const pid = normValue(playerId);
  if (pid === null) return undefined;
  if (idSystem === "espn") return espn(pid, league);
  const key = String(playerId).trim();
  const row = gsis && Object.hasOwn(gsis, key) ? gsis[key] : undefined;
  if (!row) return undefined;
  if (row.headshot) {
    const t = row.headshot.replace("/f_auto,q_auto/", "/t_headshot_desktop/f_auto/");
    return t.endsWith(".png") ? t : `${t}.png`;
  }
  return row.espn_id ? espn(row.espn_id, "nfl") : undefined;
}
