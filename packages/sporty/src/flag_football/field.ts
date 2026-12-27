import type { Color, Feature, Point, Scene, SurfaceOptions } from "../scene.js";
import { createRectangle } from "../shapes.js";
import {
  FLAG_FOOTBALL_LEAGUES,
  FLAG_FOOTBALL_SPECS,
  type FlagFootballLeague,
  type FlagFootballParamUpdates,
  type FlagFootballParams,
} from "../specs/flag_football.js";
import {
  UnknownDisplayRangeError,
  UnknownLeagueError,
  addFeature,
  addText,
  arcResolution,
  colorAt,
  convertLimits,
  displayBbox,
  mergeColors,
  mergeParams,
  seq,
} from "../surface.js";
import { rotateCoords } from "../transform.js";
import { convertUnits, normalizeUnit } from "../units.js";
import * as F from "./features.js";
import {
  FLAG_FOOTBALL_DEFAULT_COLORS,
  FLAG_FOOTBALL_DISPLAY_RANGES,
  type FlagFootballColorKey,
  type FlagFootballDisplayRange,
  type FlagFootballFeature,
} from "./types.js";

const ARRAY_FIELDS: readonly (keyof FlagFootballParams)[] = [
  "no_run_zone_distances",
  "number_distances",
  "try_mark_distances",
  "yard_line_distances",
];

const isOneOf = <T extends string>(list: readonly T[], v: string): v is T =>
  (list as readonly string[]).includes(v);

/** R `round()`: halves go to the even neighbour. */
const roundHalfEven = (v: number): number => {
  const r = Math.round(v);
  return r - v === 0.5 && r % 2 !== 0 ? r - 1 : r;
};

/**
 * Port of sportyR `geom_flag_football()`: one PolygonFeature per ggplot polygon layer and one TextFeature per
 * `ggfittext::geom_fit_text` layer, in R's layer order. The leagues are `nfl_flag` (5v5), `ifaf` (5v5), `ifaf7` (7v7) and
 * the NFHS's four fields, `nfhs_a` to `nfhs_d`. Distances (`yard_line_distances`, ...) are from the goal line; one past
 * midfield is skipped, being the reflection of one on the other half. Divergences: an unknown `displayRange` throws (R
 * falls back to "full"); custom's empty `field_units` are yards.
 */
export function flagFootballField(
  league: FlagFootballLeague | (string & {}),
  opts: SurfaceOptions<FlagFootballParamUpdates, FlagFootballColorKey, FlagFootballDisplayRange> = {},
): Scene {
  const key = league.toLowerCase();
  if (!isOneOf(FLAG_FOOTBALL_LEAGUES, key)) {
    throw new UnknownLeagueError(
      `Unknown flag football league "${league}"; expected one of: ${FLAG_FOOTBALL_LEAGUES.join(", ")}`,
    );
  }
  const range = (opts.displayRange ?? "full").toLowerCase();
  if (!isOneOf(FLAG_FOOTBALL_DISPLAY_RANGES, range)) {
    throw new UnknownDisplayRangeError(
      `Unknown flag football display range "${opts.displayRange}"; expected one of: ${FLAG_FOOTBALL_DISPLAY_RANGES.join(", ")}`,
    );
  }

  const p = mergeParams(FLAG_FOOTBALL_SPECS[key], opts.updates, ARRAY_FIELDS);
  const colors = mergeColors(FLAG_FOOTBALL_DEFAULT_COLORS, opts.colorUpdates);
  const col = (k: FlagFootballColorKey): Color => colorAt(colors[k], 0);
  arcResolution(opts.arcResolution); // validated for a uniform API; the field draws no arcs
  // R marks one unit as one yard when custom has no units, so they are yards here (feet in the other sports)
  const from = normalizeUnit(p.field_units || "yd");
  const units = normalizeUnit(opts.units ?? from);
  const conv = units === from ? undefined : ([from, units] as const);
  const { rotation = 0, xTrans = 0, yTrans = 0 } = opts;
  /** Ticks and numbers count yards, whatever units the dimensions are in. */
  const yardsPerUnit = convertUnits(1, from, "yd");

  const half = p.field_length / 2;
  const W = p.field_width;
  const ez = p.endzone_length;
  const line = p.line_thickness;
  const blt = p.boundary_line_thickness;
  const gap = p.yard_line_to_sideline;
  const tick = p.yard_tick_length;
  const dash = p.no_run_dash_length;
  const onField = (distances: readonly number[]): readonly number[] => distances.filter((d) => d <= half);

  const features: Feature[] = [];
  /** R `add_flag_feature`: reflected over the y axis, unless the feature is centred on midfield and is its own mirror image. */
  const add = (
    name: FlagFootballFeature,
    pts: readonly Point[],
    fill: Color,
    { x = 0, y = 0, reflectX = true, reflectY = false, outline = false } = {},
  ): void =>
    addFeature(
      features,
      name,
      pts,
      fill,
      { xAnchor: x, yAnchor: y, reflectX, reflectY, xTrans, yTrans, rotation },
      { ...(outline ? { stroke: fill } : {}), ...(conv ? { units: conv } : {}) },
    );
  /** The anchor of a mark `d` from the goal line. */
  const at = (d: number): { x: number; reflectX: boolean } => ({
    x: half - d,
    reflectX: Math.abs(half - d) > 1e-9,
  });

  // Layers, in R's order. Only the areas are outlined (in their own colour, so no seams show between them).
  const field = { fieldLength: p.field_length, fieldWidth: W, endzoneLength: ez };
  add(
    "field_apron",
    F.fieldApron({ ...field, boundaryThickness: blt, extraApronPadding: p.extra_apron_padding }),
    col("field_apron"),
    { outline: true },
  );
  add("half_field", F.halfField(field), col("field"), { outline: true });
  add("endzone", F.endzone(field), col("endzone"), { x: half, outline: true });
  add("sideline", F.sideline({ ...field, featureThickness: blt }), col("sideline"), {
    y: W / 2,
    reflectY: true,
  });
  add(
    "end_line",
    F.endLine({ fieldWidth: W, featureThickness: blt, boundaryThickness: blt }),
    col("end_line"),
    { x: half + ez },
  );
  add("goal_line", F.goalLine({ fieldWidth: W, featureThickness: line }), col("goal_line"), { x: half });

  const yardLine = F.crossLine({ length: W - 2 * gap, featureThickness: line });
  for (const d of onField(p.yard_line_distances)) add("yard_line", yardLine, col("yard_line"), at(d));

  if (tick > 0) {
    const yardTick = F.yardTick({ tickLength: tick, featureThickness: line });
    for (const yard of seq(1, Math.floor(half * yardsPerUnit))) {
      const anchor = at(yard / yardsPerUnit);
      add("yard_tick", yardTick, col("yard_tick"), { ...anchor, y: W / 2 - gap - tick, reflectY: true });
      add("yard_tick", yardTick, col("yard_tick"), { ...anchor, y: -tick / 2 });
    }
  }

  // Yard numbers: R places each box itself (shift, then rotate), draws it as a transparent polygon and fits the label
  // into the box's bounding box, whose centre is the rotated centre. The numbers by the +y sideline are upside down.
  const nw = p.number_width;
  const nh = p.number_height;
  const box = createRectangle(-nw / 2, nw / 2, -nh / 2, nh / 2);
  const out = (v: number): number => convertUnits(v, from, units);
  for (const d of onField(p.number_distances))
    for (const xSide of [-1, 1])
      for (const ySide of [-1, 1]) {
        const x = xSide * (half - d);
        const y = ySide * (W / 2 - p.number_to_sideline - nh / 2);
        add("yard_number_box", box, "#ffffff00", { x, y, reflectX: false });
        const [[cx, cy]] = rotateCoords([[out(x) + xTrans, out(y) + yTrans]], rotation) as [Point];
        addText(features, "yard_number", {
          fill: col("yard_number"),
          x: cx,
          y: cy,
          text: String(roundHalfEven(d * yardsPerUnit)),
          fontFamily: "sans-serif", // R sets no family: ggplot2's default
          fitBox: [out(nw), out(nh)],
          rotation: rotation + (ySide > 0 ? 180 : 0),
        });
      }

  // No-run zone lines: dashes centred on y = 0 and mirrored; one that would not fit inside the field is left out.
  const pitch = dash + p.no_run_dash_breaks;
  const dashCentres = pitch > 0 ? seq(0, W / 2, pitch).filter((c) => c + dash / 2 <= W / 2) : [];
  const noRunDash = F.crossLine({ length: dash, featureThickness: line });
  for (const d of onField(p.no_run_zone_distances))
    for (const y of dashCentres)
      add("no_run_zone_dash", noRunDash, col("no_run_zone_line"), {
        ...at(d),
        y,
        reflectY: Math.abs(y) > 1e-9,
      });

  const tryMark = F.crossLine({ length: p.try_mark_width, featureThickness: line });
  for (const d of onField(p.try_mark_distances)) add("try_mark", tryMark, col("try_mark"), at(d));

  // Display range, in the spec's units; then converted, translated, rotated.
  const inX = half + ez + blt;
  const inY = W / 2 + blt;
  const fullX = inX + p.extra_apron_padding;
  const inBounds = range === "in_bounds_only" || range === "in bounds only";
  const y = inBounds ? inY : inY + p.extra_apron_padding;
  const [x0, x1] = inBounds
    ? [-inX, inX]
    : [range.startsWith("off") ? 0 : -fullX, range.startsWith("def") ? 0 : fullX];
  const [cx, cy] = convertLimits([x0, x1], [-y, y], from, units);
  const xlim = opts.xlim ?? [cx[0] + xTrans, cx[1] + xTrans];
  const ylim = opts.ylim ?? [cy[0] + yTrans, cy[1] + yTrans];

  // R: plot_background NULL = none; our transparent default stands in for NULL.
  const background = col("plot_background");
  return {
    sport: "flag_football",
    league: key,
    units,
    bbox: displayBbox(xlim, ylim, rotation),
    origin: "center",
    ...(/^#[0-9a-f]{6}00$/i.test(background) ? {} : { background }),
    features,
  };
}
