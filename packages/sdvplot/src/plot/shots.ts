// Plot marks for shot charts: blazing-the-nets `main` lib/charts/hexShotChart.ts and shootingSignature.ts (@31427b8)
// drawn in data space, so they sit on a sporty court at any orientation.
import * as Plot from "@observablehq/plot";
import {
  BASKETBALL_ZONE_LABELS,
  type BasketballZone,
  type BasketballZoneArea,
  FRAMES,
  type Frame,
  type FrameName,
} from "@sportsdataverse/sporty";
import { type BinShape, cellPoints } from "../bins/index.js";
import { InputError } from "../errors.js";
import {
  type CellVsLeague,
  LEAGUE_PRIOR_ATTEMPTS,
  type Split,
  cellShape,
  shrunkDiff,
} from "../shots/aggregate.js";
import { type DiffScale, diffScale } from "../shots/diff.js";
import { SIGNATURE_NAME, type SignaturePoint, signatureGradient } from "../shots/signature.js";
import { stampRender } from "./link.js";
import { compose, sameRows } from "./marks.js";

type Point = [number, number];
type Polygon = { type: "Polygon"; coordinates: [Point[]] };

/** Stamp `data-sdv-id` on each drawn path, so `sdvplot/interact` can link them; silent on a mismatch. */
const stampIds = (id: (i: number) => string): Plot.RenderFunction => stampRender(id);

type TipObject = Exclude<NonNullable<Plot.MarkOptions["tip"]>, boolean | Plot.TipPointer>;
/** A caller's `tip` as options, sdvplot's default formats merged under its own key by key (the caller's keys win). */
function withFormat(
  tip: NonNullable<Plot.MarkOptions["tip"]>,
  format: Record<string, Plot.TipFormat | boolean>,
): TipObject | false {
  if (tip === false) return false;
  if (tip === true) return { format };
  if (typeof tip === "string") return { pointer: tip, format };
  const own = tip.format;
  return {
    ...tip,
    format: { ...format, ...(typeof own === "object" ? own : own === undefined ? {} : { title: own }) },
  };
}

/** Even-odd: is (x, y) inside the closed ring? */
function inRing(x: number, y: number, r: readonly Point[]): boolean {
  let inside = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i] as Point;
    const [xj, yj] = r[j] as Point;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
/** Zone tip anchors per side of the zones' extent: 40 = 1.25 ft on an NBA half court (1,520 anchors). */
const ZONE_STEPS = 40;
/**
 * Tip anchors inside the zones: a grid of step = the zones' extent / `ZONE_STEPS`, each point kept for the first ring
 * holding it. `data[i]` is that zone's area, so the tip's channels read the caller's areas.
 */
function zoneSamples<A>(
  areas: readonly A[],
  rings: readonly (readonly Point[])[],
): { data: A[]; x: number[]; y: number[] } {
  const xs = rings.flatMap((r) => r.map((p) => p[0]));
  const ys = rings.flatMap((r) => r.map((p) => p[1]));
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const step = Math.max(x1 - x0, y1 - y0) / ZONE_STEPS;
  const out: { data: A[]; x: number[]; y: number[] } = { data: [], x: [], y: [] };
  for (let i = 0; x0 + (i + 0.5) * step < x1; i++) {
    for (let j = 0; y0 + (j + 0.5) * step < y1; j++) {
      const [x, y] = [x0 + (i + 0.5) * step, y0 + (j + 0.5) * step];
      const area = areas[rings.findIndex((r) => inRing(x, y, r))];
      if (area === undefined) continue;
      out.data.push(area);
      out.x.push(x);
      out.y.push(y);
    }
  }
  return out;
}

function frameOf(f: FrameName | Frame | undefined): Frame {
  const frame = typeof f === "object" ? f : FRAMES[f ?? "nba-legacy"];
  if (frame === undefined) throw new InputError(`unknown frame "${String(f)}"`); // JS callers
  return frame;
}
/** One legacy-tenths point through a sporty frame into plot coordinates. */
function toPlot([x, y]: readonly [number, number], f: Frame): Point {
  const px = f.x({ x, y });
  const py = f.y({ x, y });
  if (px === null || py === null) throw new InputError(`frame "${f.description}" dropped point (${x}, ${y})`);
  return [px, py];
}
/** A ring through the frame, closed explicitly (GeoJSON rings repeat their first point). */
function ring(points: readonly (readonly [number, number])[], f: Frame): Point[] {
  const out = points.map((p) => toPlot(p, f));
  const first = out[0];
  if (first !== undefined) out.push([first[0], first[1]]);
  return out;
}
const polygon = (coordinates: Point[]): Polygon => ({ type: "Polygon", coordinates: [coordinates] });

/**
 * Plot's geo options sdvplot does not own pass through (tip, title, href, fx, fy, filter, className, clip, …). `x` and
 * `y` are sdvplot's: a cell's tip anchors on the cell's centre and a zone's on samples inside the zone, so neither
 * needs a mark-level anchor.
 */
export type GeoPassThrough = Omit<Plot.GeoOptions, "geometry" | "fill" | "r" | "x" | "y">;

/** Options for `shotCells`. */
export interface ShotCellsOptions extends GeoPassThrough {
  /**
   * Size per cell in legacy tenths (`sizeCells(cells, …).r`) or one size for all: a square's side, or a
   * hexagon's circumradius. 0 hides a cell.
   */
  r: readonly number[] | number;
  /**
   * The cells' shape. Default: the one `binShots`, `cellsVsLeague` or `cellsVsDistance` binned them in; `"square"`
   * for cells from elsewhere, or copied into new objects.
   */
  shape?: BinShape;
  /** Colour of each cell's shrunk FG% vs league; default `diffScale()`. */
  scale?: DiffScale;
  /** `shrunkDiff` prior in attempts; default 25 (`main`), 0 = the raw difference (`master`). */
  prior?: number;
  /** Legacy tenths to plot coordinates: a sporty frame name or `Frame`; default `"nba-legacy"`. */
  frame?: FrameName | Frame;
  /** Default `var(--sdv-muted, #525252)`, so near-average cells stay visible (`hexShotChart.ts:159-161`). */
  stroke?: Plot.ChannelValueSpec;
  /** Default 0.85 px. */
  strokeWidth?: Plot.ChannelValueSpec;
  /**
   * Drop the cells centred outside the plot's frame, as blazing-the-nets `main` drops those past its viewport
   * (`hexShotChart.ts:74`); a cell centred inside is drawn whole. Not Plot's `clip` (which cuts paths, and passes
   * through). Default true. Formerly named `clip`.
   */
  dropOutside?: boolean;
}

/**
 * Data-space squares or hexagons (the dual encoding: `r` from `sizeCells`, `fill` from `diffScale`) drawn as
 * `Plot.geo` through the plot's x/y scales, so they sit on a sporty court at any orientation. Fewest attempts first,
 * so busy cells stay on top (blazing-the-nets `main` `lib/charts/hexShotChart.ts:79`); `r = 0` is not drawn, nor
 * (by default, `dropOutside`) a cell centred outside the plot's frame. Each path carries `data-sdv-id="x,y"`, the cell's
 * legacy centre. Marks paint in array order: after `...court.marks` the cells cover the court lines under them, as
 * in `main`.
 * `tip: true` shows attempts, FG%, league FG% and the shrunk difference (formats `.1%`, `+.1%`; a `tip` object's
 * `format` overrides them key by key); every other
 * `Plot.geo` option passes through, and the cells are the mark's data, so `fx`/`fy`, `filter`, `sort` (replacing the
 * default order) and `title` read the caller's fields. A `transform` or `initializer` that makes new rows
 * (`Plot.group`, `Plot.hexbin`) throws `InputError`.
 *
 * @example
 * ```ts
 * import * as Plot from "@observablehq/plot";
 * import { shotCells, surface } from "@sportsdataverse/sdvplot/plot";
 * import { cellsVsLeague, leagueIndex } from "@sportsdataverse/sdvplot/shots";
 *
 * // Brooklyn shots from the sportsdataverse-data nba_stats_shots release, 2025-26
 * const shots = [
 *   { x_legacy: -1, y_legacy: 7, shot_distance: 1, shot_value: 2, shot_result: "Made" },
 *   { x_legacy: 0, y_legacy: 0, shot_distance: 0, shot_value: 2, shot_result: "Missed" },
 *   { x_legacy: -44, y_legacy: 252, shot_distance: 26, shot_value: 3, shot_result: "Made" },
 * ];
 * // the three shots stand in for the league; the gallery's hex chart uses the 2025-26 league's index
 * const cells = cellsVsLeague(shots, leagueIndex(shots, { side: 15 }));
 * const court = surface("nba", { displayRange: "defense" });
 * Plot.plot({ ...court.scales, marks: [...court.marks, shotCells(cells, { r: 15 })] });
 * ```
 */
export function shotCells(cells: readonly CellVsLeague[], o: ShotCellsOptions): Plot.Markish {
  const {
    r,
    shape = cellShape(cells) ?? "square",
    scale = diffScale(),
    prior = LEAGUE_PRIOR_ATTEMPTS,
    frame,
    dropOutside = true,
    stroke = "var(--sdv-muted, #525252)",
    strokeWidth = 0.85,
    sort = (a: CellVsLeague, b: CellVsLeague) => a.attempts - b.attempts,
    tip,
    channels,
    transform,
    initializer,
    render,
    ...pass
  } = o;
  const f = frameOf(frame);
  const diff = (h: CellVsLeague): number | null =>
    h.leagueFgPct === null || h.attempts === 0 ? null : shrunkDiff(h.makes, h.attempts, h.leagueFgPct, prior);
  const size = (i: number): number => (typeof r === "number" ? r : (r[i] ?? 0));
  const centre = (h: CellVsLeague): Point => toPlot([h.x, h.y], f);
  // In an initializer (not render), so a tip never points at a dropped cell.
  // ponytail: keeps a cell by its centre only, as earlier versions did: a cell centred just inside is drawn whole (and
  // tippable) though mostly off-frame. Plot's `clip: "frame"` cuts it; test every vertex if a partial cell must go.
  const inFrame: Plot.InitializerFunction = (data, facets, _channels, scales, dimensions) => {
    const { x, y } = scales;
    if (!dropOutside || !x || !y) return { data, facets };
    const { width, height, marginTop, marginRight, marginBottom, marginLeft } = dimensions;
    const keep = (i: number): boolean => {
      const [cx, cy] = centre(data[i] as CellVsLeague);
      const px: number = x(cx);
      const py: number = y(cy);
      return px >= marginLeft && px <= width - marginRight && py >= marginTop && py <= height - marginBottom;
    };
    return { data, facets: facets.map((I) => I.filter(keep)) };
  };
  const geo: Plot.GeoOptions = {
    // each path's accessible name, in the tip's terms ("147 of 181 made, 81.2%"); a caller's ariaLabel wins
    ariaLabel: (h: CellVsLeague) =>
      `${h.makes} of ${h.attempts} made${h.fgPct === null ? "" : `, ${(h.fgPct * 100).toFixed(1)}%`}`,
    ...pass,
    // each path is stamped by its input row, so a transform that makes new rows throws (sameRows)
    ...(transform === undefined ? {} : { transform: sameRows(transform) }),
    // r = 0 gives a null geometry, which Plot drops (the default `defined` filter)
    geometry: (h: CellVsLeague, i: number) =>
      size(i) > 0
        ? polygon(
            ring(
              cellPoints(shape, size(i)).map(([vx, vy]) => [h.x + vx, h.y + vy]),
              f,
            ),
          )
        : null,
    fill: (h: CellVsLeague) => scale(diff(h)),
    stroke,
    strokeWidth,
    sort: sort as NonNullable<Plot.MarkOptions["sort"]>,
    ...(tip === undefined || tip === null
      ? {}
      : {
          tip: withFormat(tip, { attempts: true, fgPct: ".1%", leagueFgPct: ".1%", diff: "+.1%" }),
          x: (h: CellVsLeague) => centre(h)[0],
          y: (h: CellVsLeague) => centre(h)[1],
        }),
    channels: {
      attempts: { value: "attempts", label: "Attempts" },
      fgPct: { value: "fgPct", label: "FG%" },
      leagueFgPct: { value: "leagueFgPct", label: "League FG%" },
      diff: { value: diff, label: "vs league (shrunk)" },
      ...channels,
    },
    render: compose(
      render,
      stampIds((i) => `${cells[i]?.x},${cells[i]?.y}`),
    ),
  };
  // An explicit initializer makes Plot ignore sort/filter/reverse; Plot.initializer folds them in first, then the
  // frame filter, then the caller's own initializer.
  const framed = Plot.initializer(geo, inFrame);
  return Plot.geo(
    cells as CellVsLeague[],
    initializer === undefined ? framed : Plot.initializer(framed, sameRows(initializer)),
  );
}

/** Options for `shotZones`. */
export interface ShotZonesOptions extends GeoPassThrough {
  /** Fill per zone (e.g. `diffScale()` of the zone's shrunk diff). */
  fill: (zone: BasketballZone) => string;
  /**
   * A label per zone at its anchor, haloed so it reads over any fill (`hexShotChart.ts:83-95`); omit for none. Labels
   * take no pointer events, so a click or hover on one reaches the zone under it. They are hidden from assistive
   * technology, so each zone's accessible name carries its label's text after the zone's name ("Paint (non-RA),
   * 136/326").
   */
  text?: (zone: BasketballZone) => string;
  /** The SAME frame as the shots (zones built with `scale: 10` are in legacy tenths); default `"nba-legacy"`. */
  frame?: FrameName | Frame;
  /** Default 0.85 (`hexShotChart.ts:110`). */
  fillOpacity?: Plot.ChannelValueSpec;
  /** Per-zone makes and attempts (`statsByZone(shots)`): with `tip`, each zone shows them. */
  stats?: Readonly<Record<BasketballZone, Split>>;
}

/**
 * sporty's zone areas (built with `scale: 10`, legacy tenths) filled per zone, plus optional haloed labels, the
 * corner strips' set vertically (blazing-the-nets `main` zones mode, `lib/charts/hexShotChart.ts:97-136`). Each
 * area's path carries `data-sdv-id` = its zone.
 *
 * Returns the zone paths, then the labels (with `text`), then the tip (with `tip`). Marks paint in array order and
 * the tip is last, so spread these marks LAST, or add other marks before them: a mark added after them paints over
 * the tip. After `...court.marks` the zone fills dim the court lines under them; `main` draws its lines after the
 * zones, but moving the court mark last would hide the zones under its floor (sporty draws lines as filled polygons).
 * For lines on top, put a second `surface` right after the paths, its `colorUpdates` setting `plot_background`,
 * `defensive_half_court`, `offensive_half_court`, `court_apron`, `two_point_range`, `painted_area`,
 * `center_circle_fill` and `free_throw_circle_fill` to `"#00000000"` so only the lines remain:
 * `const [paths, ...rest] = shotZones(areas, o)`, then `marks: [...court.marks, paths, ...lines.marks, ...rest]`.
 * The areas are the mark's data and each path is named by its zone (with `text`, then its label's text). `tip: true`
 * adds a `Plot.tip` mark that names the zone under the pointer and, with `stats` (`statsByZone(shots)`), its
 * makes/attempts and FG%. It follows the nearest of a grid of anchors inside the zones (a fortieth of their extent
 * apart, 1.25 ft on an NBA half court), so within about that of a zone edge it may name the neighbour. The tip's data
 * is the areas, so `channels` (shown in the tip) read the caller's fields; a `tip` object's `format` overrides
 * sdvplot's key by key. Every other `Plot.geo` option passes through to the zone paths.
 *
 * @example
 * ```ts
 * import * as Plot from "@observablehq/plot";
 * import { basketballZones } from "@sportsdataverse/sporty";
 * import { shotZones, surface } from "@sportsdataverse/sdvplot/plot";
 *
 * const court = surface("nba", { displayRange: "defense" });
 * const zones = shotZones(basketballZones("nba", { scale: 10 }), { fill: () => "#f7f7f7", text: (z) => z });
 * Plot.plot({ ...court.scales, marks: [...court.marks, ...zones] });
 * ```
 */
export function shotZones(areas: readonly BasketballZoneArea[], o: ShotZonesOptions): Plot.Markish[] {
  const {
    fill,
    text,
    frame,
    stats,
    fillOpacity = 0.85,
    tip,
    channels,
    transform,
    initializer,
    render,
    ...pass
  } = o;
  const f = frameOf(frame);
  const rings = areas.map((a) => ring(a.points, f));
  const marks: Plot.Markish[] = [
    Plot.geo(areas as BasketballZoneArea[], {
      // each path's accessible name: its zone, then what its label shows ("Paint (non-RA), 136/326"); a caller's
      // ariaLabel wins
      ariaLabel: (a: BasketballZoneArea) =>
        text === undefined
          ? BASKETBALL_ZONE_LABELS[a.zone]
          : `${BASKETBALL_ZONE_LABELS[a.zone]}, ${text(a.zone)}`,
      ...pass,
      ...(transform === undefined ? {} : { transform: sameRows(transform) }),
      ...(initializer === undefined ? {} : { initializer: sameRows(initializer) }),
      geometry: (_a: BasketballZoneArea, i: number) => polygon(rings[i] as Point[]),
      fill: (a: BasketballZoneArea) => fill(a.zone),
      fillOpacity,
      render: compose(
        render,
        stampIds((i) => areas[i]?.zone ?? ""),
      ),
    }),
  ];
  if (text) {
    const labels = areas.map((a) => {
      const [x, y] = toPlot(a.label, f);
      return { x, y, text: text(a.zone), vertical: a.vertical };
    });
    marks.push(
      Plot.text(labels, {
        x: "x",
        y: "y",
        text: "text",
        rotate: (d: { vertical: boolean }) => (d.vertical ? -90 : 0),
        fill: "currentColor",
        stroke: "var(--sdv-bg, white)",
        strokeWidth: 3,
        strokeLinejoin: "round",
        paintOrder: "stroke",
        ariaHidden: "true", // the zone paths' names carry the labels' text, so a screen reader hears each once
        pointerEvents: "none", // a label sits inside its zone: a click or hover on it is the zone's
      }),
    );
  }
  // the tip goes last, so nothing shotZones draws paints over it (Plot appends its own derived tips last too)
  const t =
    tip === undefined ? false : withFormat(tip, { x: false, y: false, zone: true, made: true, fgPct: ".1%" });
  if (t !== false) {
    // A geo's tip anchors on each zone's centroid, which lies outside the C-shaped mid-range: the pointer takes the
    // nearest of many anchors inside the zones instead.
    // ponytail: nearest anchor, not a hit test: within about one grid step of a zone edge the tip can name the
    // neighbour. A larger ZONE_STEPS narrows that band (more anchors, more pointer work per move).
    const { pointer: mode, ...options } = t;
    const pointer = mode === "x" ? Plot.pointerX : mode === "y" ? Plot.pointerY : Plot.pointer;
    const at = zoneSamples(areas, rings);
    marks.push(
      Plot.tip(
        at.data,
        pointer({
          x: at.x,
          y: at.y,
          channels: {
            zone: { value: (a: BasketballZoneArea) => BASKETBALL_ZONE_LABELS[a.zone], label: "Zone" },
            ...(stats === undefined
              ? {}
              : {
                  made: {
                    value: (a: BasketballZoneArea) => `${stats[a.zone].makes}/${stats[a.zone].attempts}`,
                    label: "Made",
                  },
                  fgPct: { value: (a: BasketballZoneArea) => stats[a.zone].fgPct, label: "FG%" },
                }),
            ...channels,
          },
          ...options,
        }),
      ),
    );
  }
  return marks;
}

/** Options for `shootingSignature`. */
export interface ShootingSignatureOptions {
  /** Colour of `colourDiff`; default `diffScale()`. */
  fill?: DiffScale;
  /** `"monotone-x"` (default, `main`) or `"basis"` (`master` `ShootingSignature/index.js:96`). */
  curve?: "monotone-x" | "basis";
  /**
   * Ribbon half-width in y units. Default `main`'s 20 px at the busiest distance on its 190 px [0, 1] axis, never
   * under 0.75 px (`shootingSignature.ts:13-15`, `:131-132`): `max(share / maxShare * 20, 0.75) / 190`. `master`:
   * `(p) => (1 + p.share * 199) / 200` (`ShootingSignature/index.js:73-75`, `:88-90`).
   */
  halfWidth?: (p: SignaturePoint, maxShare: number) => number;
  /** The dashed league line, faint everywhere and full strength under the ribbon (`:165-181`); default true. */
  league?: boolean;
  /**
   * A tip that follows the pointer along x: distance, FG%, league FG% and shot share (`Plot.tip` + `Plot.pointerX`).
   * An options object's `format` overrides sdvplot's key by key.
   */
  tip?: boolean | Plot.TipOptions;
}

const SVG_NS = "http://www.w3.org/2000/svg";

/**
 * The shooting signature: a ribbon along FG% by distance, as wide as the shot share and coloured along x by the
 * shrunk FG% vs league (blazing-the-nets `main` `lib/charts/shootingSignature.ts:117-213`; `master`
 * `src/components/ShootingSignature/index.js`). Input: `signaturePoints(...)`; a null `fgPct` is a gap. The gradient
 * id is a hash of its stops and its pixel x range, so two signatures on a page, or one drawn at two widths, never
 * share one (`master`'s fixed id did, `Gradient.js:10`).
 *
 * y is not clamped: the ribbon's edges are `fgPct ± halfWidth` in y units, so near 0% or 100% they pass a [0, 1]
 * domain (`main` clamps the ribbon's centre instead, which misstates FG%). To clamp them, pass
 * `y: { domain: [0, 1], clamp: true }`.
 * `tip` adds a `Plot.tip` that follows the pointer along x (`Plot.pointerX`): distance, FG%, league FG% and share.
 * It is the last mark returned, and a mark added after it paints over it, so spread these marks LAST, or add other
 * marks (a `Plot.ruleY`, say) before them.
 *
 * @example
 * ```ts
 * import * as Plot from "@observablehq/plot";
 * import { shootingSignature } from "@sportsdataverse/sdvplot/plot";
 * import { fgPctByDistance, signaturePoints, vsLeague } from "@sportsdataverse/sdvplot/shots";
 *
 * // Brooklyn shots from the sportsdataverse-data nba_stats_shots release, 2025-26
 * const shots = [
 *   { x_legacy: -1, y_legacy: 7, shot_distance: 1, shot_value: 2, shot_result: "Made" },
 *   { x_legacy: 0, y_legacy: 0, shot_distance: 0, shot_value: 2, shot_result: "Missed" },
 *   { x_legacy: -44, y_legacy: 252, shot_distance: 26, shot_value: 3, shot_result: "Made" },
 * ];
 * // the makes against all three attempts, which stand in for the league (the gallery's uses the 2025-26 league)
 * const made = fgPctByDistance(shots.filter((s) => s.shot_result === "Made"));
 * const points = signaturePoints(vsLeague(made, fgPctByDistance(shots)), { minAttempts: 1 });
 * Plot.plot({ y: { domain: [0, 1] }, marks: shootingSignature(points) });
 * ```
 */
export function shootingSignature(
  points: readonly SignaturePoint[],
  o: ShootingSignatureOptions = {},
): Plot.Markish[] {
  const curve = o.curve ?? "monotone-x";
  const { maxShare, maxFt, stops, id: gradientId } = signatureGradient(points, o.fill ?? diffScale());
  const half = o.halfWidth ?? ((p: SignaturePoint, m: number) => Math.max((p.share / m) * 20, 0.75) / 190);
  const marks: Plot.Markish[] = [];
  if (o.league ?? true) {
    const leagueLine = (strong: boolean) =>
      Plot.line(points, {
        x: "distance",
        y: (p: SignaturePoint) =>
          p.leagueFgPct === null || (strong && p.fgPct === null) ? Number.NaN : p.leagueFgPct,
        curve,
        stroke: "currentColor",
        strokeOpacity: strong ? 1 : 0.4,
        strokeDasharray: "3 3",
      });
    marks.push(leagueLine(false), leagueLine(true));
  }
  const edge = (sign: 1 | -1) => (p: SignaturePoint) =>
    p.fgPct === null ? Number.NaN : p.fgPct + sign * half(p, maxShare);
  marks.push(
    Plot.areaY(points, {
      x: "distance",
      y1: edge(-1),
      y2: edge(1),
      curve,
      stroke: "currentColor",
      strokeOpacity: 0.2,
      strokeWidth: 0.5,
      ariaLabel: () => SIGNATURE_NAME,
      render(index, scales, values, dimensions, context, next) {
        const g = next?.(index, scales, values, dimensions, context) ?? null;
        if (g === null) return null;
        const x = scales.x as (v: number) => number;
        const [x1, x2] = [String(x(0)), String(x(maxFt))];
        const id = gradientId(x1, x2); // hashes the pixel range with the colours (signatureGradient)
        g.setAttribute("fill", `url(#${id})`); // Plot sets a constant fill on the mark's <g>
        const doc = context.document;
        const grad = doc.createElementNS(SVG_NS, "linearGradient");
        grad.setAttribute("id", id);
        grad.setAttribute("gradientUnits", "userSpaceOnUse");
        grad.setAttribute("x1", x1);
        grad.setAttribute("x2", x2);
        grad.setAttribute("y1", "0");
        grad.setAttribute("y2", "0");
        for (const [offset, colour] of stops) {
          const s = doc.createElementNS(SVG_NS, "stop");
          s.setAttribute("offset", `${offset}%`);
          s.setAttribute("stop-color", colour);
          grad.appendChild(s);
        }
        const defs = doc.createElementNS(SVG_NS, "defs");
        defs.appendChild(grad);
        g.insertBefore(defs, g.firstChild);
        return g;
      },
    }),
  );
  const t = withFormat(o.tip ?? false, {
    x: (d: number) => `${d} ft`,
    y: ".1%",
    leagueFgPct: ".1%",
    share: ".1%",
  });
  if (t !== false) {
    marks.push(
      Plot.tip(
        points,
        Plot.pointerX({
          x: { value: "distance", label: "Distance" },
          y: { value: (p: SignaturePoint) => p.fgPct ?? Number.NaN, label: "FG%" },
          channels: {
            leagueFgPct: { value: "leagueFgPct", label: "League FG%" },
            share: { value: "share", label: "Share of shots" },
          },
          ...t,
        }),
      ),
    );
  }
  return marks;
}
