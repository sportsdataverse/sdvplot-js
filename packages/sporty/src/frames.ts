/** A data row: column name to value. */
export type Row = Record<string, unknown>;

/**
 * A source coordinate frame: maps a data row to surface feet. The functions receive a two-key view
 * `{ x, y }` holding the caller's chosen input columns (see {@link toSurfaceFrame}), not the full row.
 * Return `null` for a missing coordinate, never `NaN`.
 */
export interface Frame {
  x: (r: Row) => number | null;
  y: (r: Row) => number | null;
  description: string;
}

/** `null`/`undefined`/`NaN` to null; numbers as-is; numeric strings parsed (blank gives null); anything else gives null. */
const num = (v: unknown): number | null => {
  if (typeof v === "string") {
    const s = v.trim();
    if (s === "") return null;
    return Number.isNaN(Number(s)) ? null : Number(s);
  }
  return typeof v === "number" && !Number.isNaN(v) ? v : null;
};

/** Centre-origin `w`x`h` pixel canvas (y down) onto a 200x85 ft rink (y up). */
const canvasX = (v: unknown, w: number): number | null => {
  const x = num(v);
  return x === null ? null : ((x - w / 2) * 200) / w;
};
const canvasY = (v: unknown, h: number): number | null => {
  const y = num(v);
  return y === null ? null : ((h / 2 - y) * 85) / h;
};

/**
 * Registry of source frames. sporty's `xTrans`/`yTrans` move the SURFACE; these move the DATA into the
 * surface frame (feet, surface origin).
 */
export const FRAMES: {
  /**
   * stats.nba.com legacy shots. The hoop lands at `x = -41.75`, so every shot is on the -x half: pair it with
   * `displayRange: "defense"` (as sdvplot's `court_coords` documents). Positive `LOC_X` (the shooter's right facing the
   * basket) lands at positive `y`, so a left-corner three is at negative `y`.
   */
  readonly "nba-legacy": Frame;
  /**
   * stats.nba.com legacy shots with the hoop at the BOTTOM: `x = -x/10`, `y = -41.75 + y/10`. The points come out
   * ALREADY in the rotated (screen) frame of a `rotation: 90, displayRange: "defense"` scene: draw them on that court
   * as they are and never rotate them again. (`"nba-legacy"` instead gives unrotated points.) A scene's `rotation` turns
   * counter-clockwise with y up (`rotateCoords`: `(x, y)` to `(-y, x)` at 90), so this is exactly `"nba-legacy"`
   * rotated by 90. Legacy x is negated because positive `LOC_X` is the shooter's right facing the basket (stats.nba.com
   * labels it "Right Corner 3" / "Right Side"), which is the screen's left once the hoop is at the bottom.
   */
  readonly "nba-legacy-vertical": Frame;
  /**
   * HockeyTech play-by-play `xLocation`/`yLocation` (PWHL, AHL, OHL, ECHL, ...): a 600x300 canvas, top-left origin,
   * y down, centre ice at (300, 150), onto a 200x85 ft rink (y up). The canvas is stylised rather than true to scale:
   * converted end-zone faceoff dots land at about ±67 ft and ±52 ft against regulation ±69 ft, so the converted feet
   * are approximate.
   */
  readonly hockeytech: Frame;
  readonly "espn-football-0-100": Frame;
} = {
  "nba-legacy": {
    x: (r: Row): number | null => {
      const y = num(r.y);
      return y === null ? null : -47 + 5.25 + y / 10;
    },
    y: (r: Row): number | null => {
      const x = num(r.x);
      return x === null ? null : x / 10;
    },
    description:
      "stats.nba.com shot frame: tenths of a foot, hoop origin, x across the court (sdvplot court_coords; input columns default to x_legacy/y_legacy)",
  },
  "nba-legacy-vertical": {
    x: (r: Row): number | null => {
      const x = num(r.x);
      return x === null ? null : -x / 10;
    },
    y: (r: Row): number | null => {
      const y = num(r.y);
      return y === null ? null : -47 + 5.25 + y / 10;
    },
    description:
      "stats.nba.com shot frame with the hoop at the bottom: points already in a rotation-90 scene's rotated frame (do not rotate them again); x across, negated so the shooter's right (positive LOC_X) is screen left, y toward half court",
  },
  hockeytech: {
    x: (r: Row): number | null => canvasX(r.x, 600),
    y: (r: Row): number | null => canvasY(r.y, 300),
    description:
      "HockeyTech 600x300 canvas, top-left origin -> 200x85 ft centre origin (fastRhockey hockeytech_analytics: x/3-100, 42.5-y*85/300). The canvas is stylised rather than true to scale: converted end-zone faceoff dots land at about ±67 ft and ±52 ft against regulation ±69 ft, so the converted feet are approximate",
  },
  "espn-football-0-100": {
    x: (r: Row): number | null => {
      const x = num(r.x);
      return x === null ? null : x - 50;
    },
    y: (r: Row): number | null => num(r.y),
    description: "ESPN football: x is a 0-100 yardline -> -50..50 along x; y passes through (yards)",
  },
};

export type FrameName = keyof typeof FRAMES;

/** Origin bottom-left corner of a `length` x `width` surface to centre origin. */
export function frameBottomLeft(length: number, width: number): Frame {
  return {
    x: (r) => {
      const x = num(r.x);
      return x === null ? null : x - length / 2;
    },
    y: (r) => {
      const y = num(r.y);
      return y === null ? null : y - width / 2;
    },
    description: `origin bottom-left corner of a ${length} x ${width} surface`,
  };
}

/**
 * Move data rows into a surface's frame. Returns new rows (inputs untouched) with `surface_x`/`surface_y`
 * (or the names in `out`) added; missing or non-numeric inputs give `null`.
 *
 * `x`/`y` name the input columns (default `x`/`y`, or `x_legacy`/`y_legacy` for `"nba-legacy"` and
 * `"nba-legacy-vertical"`). The frame sees
 * a view `{ x: row[xCol], y: row[yCol] }`.
 *
 * @example
 * ```ts
 * import { toSurfaceFrame } from "@sportsdataverse/sporty";
 *
 * // two stats.nba.com shots (shotchartdetail, Lakers at Nuggets, 2023-10-24, game 0022300061, events 510 and 530):
 * // x_legacy / y_legacy are LOC_X / LOC_Y, tenths of a foot from the hoop
 * toSurfaceFrame(
 *   [
 *     { x_legacy: -53, y_legacy: 285, team: "LAL", player: "LeBron James" },
 *     { x_legacy: -136, y_legacy: 214, team: "DEN", player: "Nikola Jokić" },
 *   ],
 *   { from: "nba-legacy" },
 * );
 * ```
 */
export function toSurfaceFrame<R extends Row>(
  rows: readonly R[],
  o: { from: FrameName | Frame; x?: string; y?: string; out?: { x?: string; y?: string } },
): (R & { surface_x: number | null; surface_y: number | null })[] {
  const nba = o.from === "nba-legacy" || o.from === "nba-legacy-vertical";
  const f: Frame = typeof o.from === "string" ? FRAMES[o.from] : o.from;
  const xc = o.x ?? (nba ? "x_legacy" : "x");
  const yc = o.y ?? (nba ? "y_legacy" : "y");
  const ox = o.out?.x ?? "surface_x";
  const oy = o.out?.y ?? "surface_y";
  return rows.map((r) => {
    const view: Row = { x: r[xc], y: r[yc] };
    return { ...r, [ox]: f.x(view), [oy]: f.y(view) } as R & {
      surface_x: number | null;
      surface_y: number | null;
    };
  });
}
