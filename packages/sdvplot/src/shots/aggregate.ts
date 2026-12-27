// Cell aggregations, ported from blazing-the-nets `main` lib/data/aggregate.ts (@31427b8). Pure; the parity gate
// is fixtures/shots/oracle.json (hexagons). Squares run the same code on `squarebin`'s lattice.
import { BASKETBALL_ZONES, type BasketballZone, basketballZoneOf } from "@sportsdataverse/sporty";
import { type BinShape, type Binner, type BinnerOptions, type Lattice, binner } from "../bins/index.js";
import { InputError } from "../errors.js";

/**
 * A number is `{ radius }`; an object is any lattice. A `LeagueIndex` saved by 0.3.0 or earlier names no shape when
 * it holds hexagons, so `{ radius, cells }` is still read as hexagons.
 */
const latticeOf = (cell: number | BinnerOptions): Binner => {
  if (typeof cell === "number") return binner({ radius: cell });
  if (cell.shape === undefined && "radius" in cell && "cells" in cell)
    return binner({ shape: "hex", radius: cell.radius });
  return binner(cell);
};

/** The shape each cell was binned in, so `shotCells` draws it without being told. Survives filter and sort. */
const shapes = new WeakMap<object, BinShape>();
/** @internal */
export const cellShape = (cells: readonly object[]): BinShape | undefined =>
  cells[0] === undefined ? undefined : shapes.get(cells[0]);
/** @internal Each cell with `add`'s fields, still knowing its shape. */
export const withFields = <T extends object, U extends object>(
  cells: readonly T[],
  add: (c: T) => U,
): (T & U)[] =>
  cells.map((c) => {
    const out = { ...c, ...add(c) };
    const shape = shapes.get(c);
    if (shape !== undefined) shapes.set(out, shape);
    return out;
  });

/**
 * One field-goal attempt, as the `nba_stats_shots` release ships it: `x_legacy`/`y_legacy` in tenths of a foot,
 * hoop at the origin, y toward half court; `shot_distance` in ROUNDED feet. Map other schemas once, first.
 */
export interface ShotRow {
  readonly x_legacy: number;
  readonly y_legacy: number;
  readonly shot_distance: number;
  /** 2 or 3; zones read it (the scorer's call, not the coordinates). */
  readonly shot_value: number;
  /** `"Made"` or `"Missed"`. */
  readonly shot_result: string;
}

/** Attempts, makes and FG% (`makes / attempts`, null with no attempts): the counts every shot aggregate carries. */
export interface Split {
  readonly attempts: number;
  readonly makes: number;
  readonly fgPct: number | null;
}

/** @internal */
export const made = (s: ShotRow): boolean => s.shot_result === "Made"; // aggregate.ts:14
/** @internal */
export const split = (attempts: number, makes: number): Split => ({
  attempts,
  makes,
  fgPct: attempts > 0 ? makes / attempts : null,
}); // aggregate.ts:16-18

/** The shot's zone (sporty, legacy tenths). */
export const shotZone = (s: ShotRow): BasketballZone =>
  basketballZoneOf(s.x_legacy, s.y_legacy, s.shot_value, { scale: 10 });

/**
 * Inside the sidelines and in front of the baseline (aggregate.ts:81-84); releases carry a few impossible points.
 * Also finite: `main` lets `y_legacy = Infinity` through. x's bound already rejects NaN and ±Infinity.
 */
const onCourt = (s: ShotRow): boolean =>
  Math.abs(s.x_legacy) <= 250 && s.y_legacy >= -52.5 && Number.isFinite(s.y_legacy);

/** One cell of `binShots`: its centre, counts, mean shot distance and majority zone. */
export interface CellBin extends Split {
  /** Cell centre, legacy tenths. */
  readonly x: number;
  readonly y: number;
  readonly meanDistance: number;
  /** The zone most of the cell's attempts fall in (first seen wins a tie). */
  readonly zone: BasketballZone;
}

/**
 * Bin shots in DATA space (legacy tenths), dropping off-court points (aggregate.ts:86-104) and points with a
 * non-finite coordinate (`main` lets `y_legacy = Infinity` through). `cell` is any `binner` lattice: `{ side: 15 }`
 * is 1.5 ft squares and `{ shape: "hex", radius: 15 }` 1.5 ft hexagons. A bare number is `{ radius }`: squares with
 * the area of that hexagon. Bins come out in first-seen order (d3-hexbin's, for hexagons).
 *
 * @example
 * ```ts
 * import { binShots } from "@sportsdataverse/sdvplot/shots";
 *
 * // Brooklyn shots from the sportsdataverse-data nba_stats_shots release, 2025-26
 * const shots = [
 *   { x_legacy: -1, y_legacy: 7, shot_distance: 1, shot_value: 2, shot_result: "Made" },
 *   { x_legacy: 0, y_legacy: 0, shot_distance: 0, shot_value: 2, shot_result: "Missed" },
 *   { x_legacy: -44, y_legacy: 252, shot_distance: 26, shot_value: 3, shot_result: "Made" },
 * ];
 * binShots(shots, { side: 15 });
 * binShots(shots, { shape: "hex", radius: 15 });
 * ```
 */
export function binShots(shots: readonly ShotRow[], cell: number | BinnerOptions): CellBin[] {
  const lattice = latticeOf(cell);
  const bins = lattice.bins(shots.filter(onCourt), {
    x: (s) => s.x_legacy,
    y: (s) => s.y_legacy,
  });
  return bins.map((b) => {
    let distance = 0;
    let makes = 0;
    const zones = new Map<BasketballZone, number>();
    for (const s of b) {
      distance += s.shot_distance;
      if (made(s)) makes += 1;
      const z = shotZone(s);
      zones.set(z, (zones.get(z) ?? 0) + 1);
    }
    let zone: BasketballZone = "mid_range";
    let most = -1;
    for (const [z, n] of zones) {
      if (n > most) {
        zone = z;
        most = n;
      }
    }
    const out: CellBin = {
      x: b.x,
      y: b.y,
      ...split(b.length, makes),
      meanDistance: distance / b.length,
      zone,
    };
    shapes.set(out, lattice.shape);
    return out;
  });
}

/**
 * League attempts behind a cell's league rate before it falls back to the zone, and the colour prior: one number for
 * both (aggregate.ts:106-110). It is blazing-the-nets' tunable, set in its commit 25c3ab9f ("shrunk colours"), not a
 * derived or measured constant; `cellsVsLeague`'s `minLeague`, `shrunkDiff`'s `k` and `signaturePoints`' `prior`
 * override it per call.
 */
export const LEAGUE_PRIOR_ATTEMPTS = 25;

/**
 * FG% minus the league rate `league`, shrunk toward it by a `k`-attempt prior: `(makes + k*L)/(attempts + k) - L`
 * (aggregate.ts:112-119). `k = 0` is the raw difference (blazing-the-nets `master`). For colour, not labels.
 *
 * @example
 * ```ts
 * import { LEAGUE_PRIOR_ATTEMPTS, shrunkDiff } from "@sportsdataverse/sdvplot/shots";
 *
 * // Brooklyn 2025-26, the radius-15 hexagon centred (77.9, 45): 4 of 4, where the league made 270 of 636
 * shrunkDiff(4, 4, 270 / 636, LEAGUE_PRIOR_ATTEMPTS); // +0.08, not the raw +0.58
 * ```
 */
export function shrunkDiff(
  makes: number,
  attempts: number,
  league: number,
  k: number = LEAGUE_PRIOR_ATTEMPTS,
): number {
  return (makes + k * league) / (attempts + k) - league;
}

/** One league cell in a `LeagueIndex`: centre (legacy tenths), attempts and FG%. */
export interface LeagueCell {
  readonly x: number;
  readonly y: number;
  readonly attempts: number;
  readonly fgPct: number | null;
}
/**
 * A season's league cells and zone rates on one lattice (`{ shape: "square", side }`, or `{ shape: "hex", radius }`):
 * plain JSON, computed once (aggregate.ts:125-146). blazing-the-nets names the cells `hexes`; here they are `cells`
 * for either shape, so map that key when loading its JSON. An index saved by 0.3.0 has no `shape` when it holds
 * hexagons (`{ radius, cells, zones }`), and still works; `leagueIndex` always names one now.
 */
export type LeagueIndex = (Lattice | { readonly shape?: never; readonly radius: number }) & {
  readonly cells: readonly LeagueCell[];
  readonly zones: Readonly<Record<BasketballZone, Split>>;
};
/** A player cell with the league FG% it is compared to (`cellsVsLeague`, `cellsVsDistance`); null with no league figure. */
export interface CellVsLeague extends CellBin {
  readonly leagueFgPct: number | null;
}

/**
 * The league index every player chart compares against (aggregate.ts:140-146), on any lattice `binShots` takes;
 * it stores the resolved lattice, so squares sized by `radius` keep their `side`.
 *
 * @example
 * ```ts
 * import { leagueIndex } from "@sportsdataverse/sdvplot/shots";
 *
 * // Brooklyn shots from the sportsdataverse-data nba_stats_shots release, 2025-26
 * const shots = [
 *   { x_legacy: -1, y_legacy: 7, shot_distance: 1, shot_value: 2, shot_result: "Made" },
 *   { x_legacy: 0, y_legacy: 0, shot_distance: 0, shot_value: 2, shot_result: "Missed" },
 *   { x_legacy: -44, y_legacy: 252, shot_distance: 26, shot_value: 3, shot_result: "Made" },
 * ];
 * leagueIndex(shots, { side: 15 }).cells;
 * ```
 */
export function leagueIndex(league: readonly ShotRow[], cell: number | BinnerOptions): LeagueIndex {
  const { lattice } = latticeOf(cell);
  return {
    ...lattice,
    cells: binShots(league, lattice).map(({ x, y, attempts, fgPct }) => ({ x, y, attempts, fgPct })),
    zones: statsByZone(league),
  };
}

const centres = new WeakMap<LeagueIndex, Map<string, LeagueCell>>();
/**
 * Player cells with the league FG% of the SAME cell (the player is binned on the index's own lattice, so the
 * centres are equal); a cell the league shot fewer than `minLeague` times from falls back to its zone's league rate
 * (aggregate.ts:155-165; blazing-the-nets `main`).
 *
 * @example
 * ```ts
 * import { cellsVsLeague, leagueIndex } from "@sportsdataverse/sdvplot/shots";
 *
 * // Brooklyn shots from the sportsdataverse-data nba_stats_shots release, 2025-26
 * const made = { x_legacy: 0, y_legacy: 0, shot_distance: 0, shot_value: 2, shot_result: "Made" };
 * const missed = { ...made, shot_result: "Missed" };
 * cellsVsLeague([made], leagueIndex([made, missed], { side: 15 }));
 * ```
 */
export function cellsVsLeague(
  player: readonly ShotRow[],
  league: LeagueIndex,
  minLeague: number = LEAGUE_PRIOR_ATTEMPTS,
): CellVsLeague[] {
  let byCentre = centres.get(league);
  if (byCentre === undefined) {
    byCentre = new Map(league.cells.map((h) => [`${h.x},${h.y}`, h]));
    centres.set(league, byCentre);
  }
  const index = byCentre;
  return withFields(binShots(player, league), (h) => {
    const l = index.get(`${h.x},${h.y}`);
    return { leagueFgPct: l && l.attempts >= minLeague ? l.fgPct : league.zones[h.zone].fgPct };
  });
}

/** How a cell's attempts set its size: `main` (sqrt to the 95th percentile) or `master` (linear, capped). */
export type SizeRule = "sqrt-p95" | "linear-cap";
/** Options for `sizeCells`: the lattice (or its `LeagueIndex`), the rule, and which cells are drawn how large. */
export type SizeCellsOptions = BinnerOptions & {
  /** Default `"sqrt-p95"`. */
  readonly rule?: SizeRule;
  /**
   * Cells under this many attempts get size 0 (not drawn); they still count in `binShots`' cells and totals.
   * Default 2: single attempts are not drawn (blazing-the-nets' 2021 `Hexagon/index.js` `renderSize`).
   */
  readonly minAttempts?: number;
  /**
   * The largest drawn cell as a share of the lattice's full size, in (0, 1]. Default 0.88, so neighbours never touch
   * even at the cap: a full-size hexagon or square shares its edges with the next one. 1 is the full cell.
   */
  readonly fill?: number;
};
/** `sizeCells`' result: each cell's size, the cap, the size of any count, and the counts for a size key. */
export interface CellSizes {
  /** Size per cell in legacy tenths: a square's side, or a hexagon's circumradius. 0 hides a cell. */
  readonly r: readonly number[];
  /** Attempts at which size saturates. */
  readonly cap: number;
  /** The size of any attempt count, for a size key. */
  readonly size: (attempts: number) => number;
  /**
   * A size key: `minAttempts`, half the cap, the cap (blazing-the-nets `main` `lib/charts/hexShotChart.ts:199`, which
   * started at 1), without repeats.
   */
  readonly steps: readonly number[];
}

/** d3-array 3.2.4 `quantile` (src/quantile.js:10-20, R-7) over finite values; undefined when there are none. */
function quantile(values: readonly number[], p: number): number | undefined {
  const v = values.filter((x) => x != null && !Number.isNaN(x)).sort((a, b) => a - b);
  const n = v.length;
  if (n === 0) return undefined;
  if (p <= 0 || n < 2) return v[0];
  if (p >= 1) return v[n - 1];
  const i = (n - 1) * p;
  const i0 = Math.floor(i);
  const v0 = v[i0] as number;
  const v1 = v[i0 + 1] as number;
  return v0 + (v1 - v0) * (i - i0);
}

/**
 * Frequency size for each cell (the dual encoding's size half; colour is `diffScale`), on the lattice's full cell
 * size `R` (a square's side, or a hexagon's radius; pass the index itself: `sizeCells(cells, index)`).
 * `"sqrt-p95"` (default, `main` `hexShotChart.ts:65-81`): a sqrt scale of attempts, capped at the 95th percentile of
 * all the cells so one busy rim cell does not shrink the rest; area follows attempts for either shape.
 * `"linear-cap"` (`master` `Hexagon/index.js:22-30`): attempts in tenths, capped at `R`.
 * Under either rule a cell under `minAttempts` (default 2) is not drawn, and the drawn size is `fill` (default 0.88)
 * times the rule's, so the busiest cells stop short of their neighbours. `main` drew every cell up to full size:
 * `{ minAttempts: 1, fill: 1 }`; `master` is `{ rule: "linear-cap", fill: 1 }`. Throws `InputError` on a
 * `minAttempts` that is not a finite number, or a `fill` outside (0, 1].
 *
 * @example
 * ```ts
 * import { binShots, sizeCells } from "@sportsdataverse/sdvplot/shots";
 *
 * // Brooklyn shots from the sportsdataverse-data nba_stats_shots release, 2025-26
 * const shots = [
 *   { x_legacy: -1, y_legacy: 7, shot_distance: 1, shot_value: 2, shot_result: "Made" },
 *   { x_legacy: 0, y_legacy: 0, shot_distance: 0, shot_value: 2, shot_result: "Missed" },
 *   { x_legacy: -44, y_legacy: 252, shot_distance: 26, shot_value: 3, shot_result: "Made" },
 * ];
 * sizeCells(binShots(shots, { side: 15 }), { side: 15 }).r; // the 2-attempt rim cell at 0.88 of full size, the 1-attempt three not drawn
 * ```
 */
export function sizeCells(cells: readonly { readonly attempts: number }[], o: SizeCellsOptions): CellSizes {
  // cells binned as hexagons keep `{ radius }` a hexagon's
  const hex =
    o.shape === undefined &&
    "radius" in o &&
    !("side" in o) &&
    o.equalArea !== true &&
    cellShape(cells) === "hex";
  const R = (hex ? binner({ shape: "hex", radius: o.radius }) : latticeOf(o)).size; // throws InputError on a size that is not a finite number > 0
  const min = o.minAttempts ?? 2;
  const fill = o.fill ?? 0.88;
  if (!Number.isFinite(min))
    throw new InputError(`sizeCells minAttempts must be a finite number, got ${String(min)}`);
  if (!(fill > 0 && fill <= 1)) throw new InputError(`sizeCells fill must be in (0, 1], got ${String(fill)}`);
  let cap: number;
  let full: (a: number) => number;
  if ((o.rule ?? "sqrt-p95") === "sqrt-p95") {
    cap = Math.max(
      2,
      Math.ceil(
        quantile(
          cells.map((h) => h.attempts),
          0.95,
        ) ?? 2,
      ),
    );
    const top = Math.sqrt(cap);
    full = (a) => R * Math.min(1, Math.max(0, Math.sqrt(Math.max(0, a)) / top));
  } else {
    cap = R;
    full = (a) => Math.min(R, Math.max(0, a));
  }
  const size = (a: number): number => (a < min ? 0 : fill * full(a));
  const first = Math.max(1, Math.ceil(min));
  const last = Math.max(first, cap);
  const mid = Math.max(first + 1, Math.round(cap / 2));
  return {
    r: cells.map((h) => size(h.attempts)),
    cap,
    size,
    steps: [first, ...(mid < last ? [mid] : []), ...(last > first ? [last] : [])],
  };
}

/**
 * Attempts, makes and FG% per zone (aggregate.ts:269-277).
 *
 * @example
 * ```ts
 * import { statsByZone } from "@sportsdataverse/sdvplot/shots";
 *
 * // a Brooklyn corner three, 2025-26 (sportsdataverse-data nba_stats_shots)
 * statsByZone([{ x_legacy: 237, y_legacy: 34, shot_distance: 24, shot_value: 3, shot_result: "Made" }]);
 * ```
 */
export function statsByZone(shots: readonly ShotRow[]): Record<BasketballZone, Split> {
  const acc = new Map<BasketballZone, [number, number]>(BASKETBALL_ZONES.map((z) => [z, [0, 0]]));
  for (const s of shots) {
    const z = acc.get(shotZone(s));
    if (z === undefined) continue;
    z[0] += 1;
    if (made(s)) z[1] += 1;
  }
  return Object.fromEntries(
    BASKETBALL_ZONES.map((z) => {
      const [a, m] = acc.get(z) ?? [0, 0];
      return [z, split(a, m)];
    }),
  ) as Record<BasketballZone, Split>;
}
