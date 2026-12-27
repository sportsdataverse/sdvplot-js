/**
 * The visx adapter: team logos as an axis' `tickComponent`, team logos and player headshots as marks you place at a
 * scale's output, and team colours for the marks' `fill` / `stroke`. Pure: no `@visx/*` package is imported (the prop
 * types here are structural, read from visx 4); React's `createElement` builds the SVG `<image>` each function
 * returns. Call after `loadLeague(league)` / `preloadAll()`.
 */
import { type Key, type ReactElement, createElement } from "react";
import { withFace } from "./_face-react.js";
import { type FaceOptions, isFace } from "./_face.js";
import { type Row, aspect, checkAlpha, colorPalette, imageSource, place, seasons } from "./_web.js";
import { InputError } from "./errors.js";
import type { EspnHeadshotLeague } from "./headshots.js";
import { type Placement, placedName } from "./placement.js";
import type { Value } from "./resolve.js";
import type { HeadshotIdSystem, IdSystem, League, MarkType, SeasonInput, Variant, Which } from "./types.js";

export type { Row } from "./_web.js";
export { embedSources } from "./_web.js"; // public: build `embed` with it, as for the other adapters

/**
 * What visx's `<Axis tickComponent>` hands its component: the tick's anchor in px and its formatted label, here the
 * team (abbreviation, name or id; see `idSystem`). visx adds the axis' `tickLabelProps` (`fill`, `fontSize`, `dx`, `dy`,
 * `angle`, `verticalAnchor`, ...): a logo uses `fontSize` for its gap, and a tick with no logo is drawn from the same
 * props the way visx's own `<Text>` draws a single line (a rotation, a vertical anchor, every other prop passed
 * through). The text has no styling of its own: set `fill` and `fontSize` through the axis' `tickLabelProps`. It is a
 * single line: `width` and `scaleToFit` are ignored (visx measures the text in the DOM to shrink it; this adapter does
 * not), so a long label is not shrunk.
 */
export interface VisxTickProps {
  /** The tick's anchor in px. For a bottom or top axis, a band scale's tick is at the band's centre. */
  x?: number | string | undefined;
  /** The tick's anchor in px. visx has already added the label's font size (at least 10) to a bottom axis' tick. */
  y?: number | string | undefined;
  /** The tick's label: visx formats the tick value with the axis' `tickFormat`, or `String`. */
  formattedValue?: string | undefined;
  fill?: string | undefined;
  fontSize?: number | string | undefined;
  fontFamily?: string | undefined;
  fontWeight?: number | string | undefined;
  dx?: number | string | undefined;
  dy?: number | string | undefined;
  textAnchor?: string | undefined;
  /** Degrees, drawn as `rotate(angle, x, y)` as visx's `<Text>` does. */
  angle?: number | undefined;
  /** "start" | "middle" | "end" (default "end"), as visx's `<Text>`. */
  verticalAnchor?: string | undefined;
  /** Any other prop visx passes (`className`, `opacity`, `style`, ...) goes to the label's `<text>`. */
  [prop: string]: unknown;
}
/** What `logoTick` returns: give it to an axis as `tickComponent`. */
export type TickRenderer = (props: VisxTickProps) => ReactElement;
/**
 * What `logoMark` and `headshotMark` return: call it with a datum and its position in px (a band scale's `x` may be
 * `undefined`: nothing is drawn). Give `key` when you call it inside a `.map`, as for any React element.
 */
export type MarkRenderer = (props: {
  x?: number | undefined;
  y?: number | undefined;
  datum: object;
  key?: Key | undefined;
}) => ReactElement | null;

/** Which side of its axis the tick labels are drawn. visx's `<AxisBottom>` is "bottom", `<AxisLeft>` "left". */
export type AxisSide = "bottom" | "left" | "top" | "right";

interface Shared {
  /** The mark's height in px (1 or more). Default 24. */
  size?: number;
  /** Opacity in [0, 1]. Default 1. */
  alpha?: number;
  /**
   * url → data URI map from `embedSources`, to inline the images. Its keys must be the exact image URLs the mark
   * requests, so build it for the same players and `league` (and `idSystem`) you render; a URL with no entry stays a
   * remote URL, with no warning.
   */
  embed?: ReadonlyMap<string, string>;
}
/** Options for `logoMark`. */
export interface VisxMarkOptions extends Shared {
  /** The field of each datum holding the team: abbreviation, name or id (see `idSystem`). */
  team: string;
  /** The league the teams belong to, e.g. "nfl". */
  league: League;
  /** A season (number or string) for every mark, or the name of the datum field holding each one's season. */
  season?: SeasonInput;
  /** Logo variant, e.g. "dark". Default "default". */
  variant?: Variant;
  /** How the team values are read. Default "auto". */
  idSystem?: IdSystem;
}
/** Options for `headshotMark`. */
export interface VisxHeadshotOptions extends Shared, FaceOptions {
  /** The field of each datum holding the player: ESPN athlete ids, or nflverse gsis ids (needs `loadGsis()` first). */
  player: string;
  /** The league the players belong to (an ESPN headshot league), e.g. "nfl". */
  league: EspnHeadshotLeague;
  /** How the player values are read: "espn" (default) or "gsis". */
  idSystem?: HeadshotIdSystem;
  /**
   * The NAME OF THE DATUM FIELD holding the player's name (not the text itself), for the image's accessible name
   * ("Patrick Mahomes headshot"). Without it, or for a datum with none, the name is the player id.
   */
  label?: string;
}
/** Options for `logoTick`. */
export interface VisxTickOptions {
  /** The league the axis' teams belong to, e.g. "nba". */
  league: League;
  /** The season the axis' teams are resolved for. */
  season?: SeasonInput;
  /** The logo's height in px, 1 or more. Default 24. */
  size?: number;
  /** Logo variant, e.g. "dark". Default "default". */
  variant?: Variant;
  /** "logo" (default) or "wordmark". */
  markType?: MarkType;
  /** How the tick values are read. Default "auto". */
  idSystem?: IdSystem;
  /**
   * Which side of the axis the ticks are on. Default: read from the tick's `textAnchor` (end is left, start is right,
   * middle with a negative `dy` is top), else "bottom". Set it when you give your own `tickLabelProps`.
   */
  orientation?: AxisSide;
  /**
   * url → data URI map from `embedSources`, to inline the logos. Its keys must be the exact image URLs the ticks
   * request, so build it with the same `season`, `variant`, `markType` and `idSystem` you render with; a URL with no
   * entry stays a remote URL, with no warning.
   */
  embed?: ReadonlyMap<string, string>;
}

// checkSize, px and image are the Recharts adapter's, copied: each adapter stays one self-contained module (no shared
// React helper module exists, and _web.ts is imported by adapters that must not load React).
function checkSize(size: unknown): number {
  if (!(typeof size === "number" && Number.isFinite(size) && size > 0))
    throw new InputError(`size is an image height in px > 0, got ${String(size)}`);
  if (size < 1)
    throw new InputError(
      `size is a height in px, not a fraction of the plot (echarts' \`height\`): got ${size}, which draws a sub-pixel image`,
    );
  return size;
}
/** A CSS px length: a number, or a string such as "40px" or "40" (not "2em"). */
const cssPx = (v: unknown): number | undefined =>
  typeof v === "string" && /^\s*\d+(\.\d+)?(px)?\s*$/.test(v) ? Number.parseFloat(v) : px(v);
const px = (v: unknown): number | undefined => {
  const n = typeof v === "string" ? Number(v) : v;
  return typeof n === "number" && Number.isFinite(n) ? n : undefined;
};

function image(
  p: Placement,
  kind: string,
  label: string,
  at: { x: number; y: number; cx: number; cy: number },
  h: number,
  alpha: number,
  embed: ReadonlyMap<string, string> | undefined,
  key?: Key | undefined,
  face: FaceOptions = {},
): ReactElement {
  const img = createElement("image", {
    href: imageSource(p, embed),
    x: at.x,
    y: at.y,
    width: h * aspect(p),
    height: h,
    preserveAspectRatio: "xMidYMid meet",
    role: "img",
    "aria-label": `${label} ${kind}`,
    "data-sdv-id": p.id,
    "data-sdv-kind": kind,
    "data-sdv-x": String(at.cx),
    "data-sdv-y": String(at.cy),
    "data-sdv-frame": "1",
  });
  return withFace(img, p.id, face, {
    ...(key === undefined ? {} : { key }),
    ...(alpha === 1 ? {} : { opacity: alpha }),
  });
}

function mark(
  kind: "logo" | "headshot",
  column: string,
  o: VisxMarkOptions | VisxHeadshotOptions,
): MarkRenderer {
  const h = checkSize(o.size ?? 24);
  const alpha = checkAlpha(o.alpha ?? 1);
  if (kind === "headshot") isFace(o as VisxHeadshotOptions); // a bad clip throws here, not at render
  return ({ x, y, datum, key }) => {
    const cx = px(x);
    const cy = px(y);
    if (cx === undefined || cy === undefined) return null;
    const row = (datum ?? {}) as Row;
    const raw = row[column] as Value;
    if (raw === undefined || raw === null) return null;
    let ps: Placement[];
    if (kind === "headshot") {
      const ho = o as VisxHeadshotOptions;
      ps = place([cx], [cy], [raw], { league: ho.league, kind, idSystem: ho.idSystem ?? "espn" });
    } else {
      const mo = o as VisxMarkOptions;
      const season = seasons([row], mo.season);
      ps = place([cx], [cy], [raw], {
        league: mo.league,
        kind,
        ...(season === undefined ? {} : { season }),
        ...(mo.variant === undefined ? {} : { variant: mo.variant }),
        ...(mo.idSystem === undefined ? {} : { idSystem: mo.idSystem }),
      });
    }
    const p = ps[0];
    if (p === undefined) return null; // no mark: nothing drawn, one warning (placeSync), as sdvplot/recharts
    const w = h * aspect(p);
    const name = kind === "headshot" ? (o as VisxHeadshotOptions).label : undefined;
    const given = name === undefined ? undefined : row[name];
    return image(
      p,
      kind,
      typeof given === "string" && given !== "" ? given : placedName(p, o.league, raw),
      { x: cx - w / 2, y: cy - h / 2, cx, cy },
      h,
      alpha,
      o.embed,
      key,
      kind === "headshot" ? (o as VisxHeadshotOptions) : {},
    );
  };
}

/**
 * A team's logo centred on a point, for each datum: the SVG `<image>` of the team in the datum's `team` field, `size`
 * px tall. Call the result where you place a mark, with the datum and its position from your scales. A datum with no
 * team value, or a team with no logo, draws nothing (a team that does not resolve warns once).
 *
 * @example
 * ```tsx
 * import { loadLeague } from "@sportsdataverse/sdvplot";
 * import { logoMark } from "@sportsdataverse/sdvplot/visx";
 *
 * await loadLeague("nfl");
 * const logo = logoMark({ team: "team", league: "nfl", size: 28 });
 * // in your <svg>, for each row: the position comes from your scales, e.g. x: xScale(r.pf), y: yScale(r.pa)
 * logo({ x: 100, y: 50, datum: { team: "KC" } });
 * ```
 */
export function logoMark(o: VisxMarkOptions): MarkRenderer {
  return mark("logo", o.team, o);
}

/**
 * A player's headshot centred on a point, for each datum: `size` px tall (default 24), the aspect ESPN serves
 * (600:436). The player is an ESPN athlete id, or an nflverse gsis id (needs `loadGsis()` first; set `idSystem`). An id
 * with no headshot draws nothing and warns once. A datum whose player field is absent or null is skipped silently; a
 * non-null value that is no id warns once; an ESPN id's URL is built without checking the image exists, so an id ESPN
 * has no photo for draws an image that fails to load, with no warning.
 *
 * @example
 * ```tsx
 * import { headshotMark } from "@sportsdataverse/sdvplot/visx";
 *
 * const shot = headshotMark({ player: "athlete_id", league: "nfl", label: "name", size: 30 });
 * // for each row, at the position your scales give it: <g>{rows.map((r) => shot({ key: r.athlete_id, x: 80, y: 40, datum: r }))}</g>
 * shot({ x: 80, y: 40, datum: { athlete_id: "3139477", name: "Patrick Mahomes" } });
 * ```
 */
export function headshotMark(o: VisxHeadshotOptions): MarkRenderer {
  return mark("headshot", o.player, o);
}

/**
 * A tick's text where it has no logo: visx's `<Text>` for one line, from the props visx hands the tick (so the same
 * `fill`, `fontSize`, `className`, `style` ... the axis' `tickLabelProps` gave, and no styling of its own). The label
 * is an `<svg>` offset by `dx`/`dy` around a `<text>` rotated by `angle`, its single `<tspan>` moved by the vertical anchor.
 */
function tickText(props: VisxTickProps, value: string): ReactElement {
  const {
    dx = 0,
    dy = 0,
    textAnchor = "start",
    verticalAnchor = "end",
    angle,
    formattedValue,
    x = 0,
    y = 0,
    width,
    scaleToFit,
    lineHeight,
    capHeight,
    ...text
  } = props;
  // the label is `value`, formatted by the caller; the others are visx <Text> props that are no SVG attribute
  void [formattedValue, width, scaleToFit, lineHeight, capHeight];
  const valid = (v: unknown) => (typeof v === "number" && Number.isFinite(v)) || typeof v === "string";
  const frame = { x: dx, y: dy, fontSize: props.fontSize, style: { overflow: "visible" } };
  if (!(valid(x) && valid(y))) return createElement("svg", frame); // visx draws no text for a non-finite position
  const startDy = verticalAnchor === "start" ? "0.71em" : verticalAnchor === "middle" ? "0.355em" : "0em";
  return createElement(
    "svg",
    frame,
    createElement(
      "text",
      { transform: angle ? `rotate(${angle}, ${x}, ${y})` : "", x, y, ...text, textAnchor },
      createElement("tspan", { x, dy: startDy }, value),
    ),
  );
}

/** The side a tick is on, from the axis' own label placement when `orientation` is not given. */
function sideOf(o: VisxTickOptions, props: VisxTickProps): AxisSide {
  if (o.orientation !== undefined) return o.orientation;
  if (props.textAnchor === "end") return "left";
  if (props.textAnchor === "start") return "right";
  const dy = typeof props.dy === "string" ? Number.parseFloat(props.dy) : props.dy;
  return props.textAnchor === "middle" && typeof dy === "number" && dy < 0 ? "top" : "bottom";
}

/**
 * An axis' `tickComponent` that draws each tick's team logo, `size` px tall, where its label would be (under a bottom
 * axis, left of a left one). A tick that resolves to no logo keeps its text label. Set `orientation` to the axis'
 * side: visx does not tell a tick component which axis it is on.
 *
 * @example
 * ```tsx
 * import { loadLeague } from "@sportsdataverse/sdvplot";
 * import { logoTick } from "@sportsdataverse/sdvplot/visx";
 *
 * await loadLeague("nba");
 * // give it to an axis: <AxisBottom scale={x} tickComponent={logoTick({ league: "nba", size: 32 })} />
 * const tick = logoTick({ league: "nba", size: 32 });
 * tick({ x: 50, y: 10, formattedValue: "Lakers" });
 * ```
 */
export function logoTick(o: VisxTickOptions): TickRenderer {
  const h = checkSize(o.size ?? 24);
  const kind = o.markType ?? "logo";
  return (props) => {
    const side = sideOf(o, props);
    const x = px(props.x) ?? 0;
    const y = px(props.y) ?? 0;
    const value = props.formattedValue;
    const p = place([x], [y], [value as Value], {
      league: o.league,
      kind,
      ...(o.season === undefined ? {} : { season: o.season }),
      ...(o.variant === undefined ? {} : { variant: o.variant }),
      ...(o.idSystem === undefined ? {} : { idSystem: o.idSystem }),
    })[0];
    const fs = cssPx(props.fontSize) ?? 10;
    if (p === undefined) return tickText(props, String(value ?? ""));
    const w = h * aspect(p);
    const gap = fs / 4; // visx's own 0.25em between a tick and its label
    // visx moves a bottom axis' tick down by the label's font size (at least 10): the logo starts at the tick's end
    const at =
      side === "left"
        ? { x: x - w - gap, y: y - h / 2 }
        : side === "right"
          ? { x: x + gap, y: y - h / 2 }
          : side === "top"
            ? { x: x - w / 2, y: y - h - gap }
            : {
                x: x - w / 2,
                y: y - Math.max(10, typeof props.fontSize === "number" ? props.fontSize : 0) + gap,
              };
    return image(p, kind, placedName(p, o.league, value), { ...at, cx: x, cy: y }, h, 1, o.embed);
  };
}

/** Options for `teamColorPalette`. */
export interface VisxColorOptions {
  /** "primary" (default) or "secondary". */
  which?: Which;
  season?: SeasonInput;
  idSystem?: IdSystem;
  /** The colour of a team that does not resolve. Default "#808080". */
  fallback?: string;
  /**
   * The chart's background. A resolved team's colour under 3:1 contrast against it gives way to the team's other
   * colour, or is lightened (on a dark background) or darkened until it reads, and one too close to an earlier team's
   * takes the team's other colour or a nearby one that tells the two apart. `fallback` (an unresolved team) is never
   * adjusted, so pick one that reads on your background.
   */
  background?: string;
}

/**
 * One `#hex` per team, in the order given, for a mark's `fill` or `stroke`. The same palette as the Recharts adapter's, so a
 * team has one colour across libraries.
 *
 * @example
 * ```ts
 * import { loadLeague } from "@sportsdataverse/sdvplot";
 * import { teamColorPalette } from "@sportsdataverse/sdvplot/visx";
 *
 * await loadLeague("nfl");
 * teamColorPalette("nfl", ["KC", "BUF"]);
 * ```
 */
export function teamColorPalette(
  league: League,
  teams: readonly unknown[],
  o: VisxColorOptions = {},
): string[] {
  return colorPalette(league, teams, o);
}
