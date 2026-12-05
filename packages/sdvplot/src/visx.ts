/**
 * The visx adapter: team logos as an axis' `tickComponent`, team logos and player headshots as marks you place at a
 * scale's output, and team colours for the marks' `fill` / `stroke`. Pure: no `@visx/*` package is imported (the prop
 * types here are structural, read from visx 4); React's `createElement` builds the SVG `<image>` each function
 * returns. Call after `loadLeague(league)` / `preloadAll()`.
 */
import { type ReactElement, createElement } from "react";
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
 * team (abbreviation, name or id; see `idSystem`). visx adds text props (`fill`, `fontSize`, ...), which a logo ignores
 * and the text fallback uses for `fill`.
 */
export interface VisxTickProps {
  x?: number | string | undefined;
  y?: number | string | undefined;
  /** The tick's label: visx formats the tick value with the axis' `tickFormat`, or `String`. */
  formattedValue?: string | undefined;
  fill?: string | undefined;
}
/** What `logoTick` returns: give it to an axis as `tickComponent`. */
export type TickRenderer = (props: VisxTickProps) => ReactElement;
/** What `logoMark` and `headshotMark` return: call it with a datum and its position in px. */
export type MarkRenderer = (props: { x: number; y: number; datum: object }) => ReactElement | null;

/** Which side of its axis the tick labels are drawn. visx's `<AxisBottom>` is "bottom", `<AxisLeft>` "left". */
export type AxisSide = "bottom" | "left" | "top" | "right";

interface Shared {
  /** The mark's height in px (1 or more). Default 24. */
  size?: number;
  /** Opacity in [0, 1]. Default 1. */
  alpha?: number;
  /** url → data URI map from `embedSources`, to inline the images. */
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
export interface VisxHeadshotOptions extends Shared {
  /** The field of each datum holding the player's ESPN athlete id. */
  player: string;
  league: EspnHeadshotLeague;
  /** How the player values are read. Default "espn". */
  idSystem?: HeadshotIdSystem;
}
/** Options for `logoTick`. */
export interface VisxTickOptions {
  league: League;
  /** The season the axis' teams are resolved for. */
  season?: SeasonInput;
  /** The logo's height in px, 1 or more. Default 24. */
  size?: number;
  variant?: Variant;
  /** "logo" (default) or "wordmark". */
  markType?: MarkType;
  /** How the tick values are read. Default "auto". */
  idSystem?: IdSystem;
  /** Which side of the axis the ticks are on. Default "bottom". */
  orientation?: AxisSide;
  embed?: ReadonlyMap<string, string>;
}

function checkSize(size: unknown): number {
  if (!(typeof size === "number" && Number.isFinite(size) && size > 0))
    throw new InputError(`size is an image height in px > 0, got ${String(size)}`);
  if (size < 1)
    throw new InputError(
      `size is a height in px, not a fraction of the plot (echarts' \`height\`): got ${size}, which draws a sub-pixel image`,
    );
  return size;
}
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
): ReactElement {
  return createElement("image", {
    href: imageSource(p, embed),
    x: at.x,
    y: at.y,
    width: h * aspect(p),
    height: h,
    preserveAspectRatio: "xMidYMid meet",
    ...(alpha === 1 ? {} : { opacity: alpha }),
    role: "img",
    "aria-label": `${label} ${kind}`,
    "data-sdv-id": p.id,
    "data-sdv-kind": kind,
    "data-sdv-x": String(at.cx),
    "data-sdv-y": String(at.cy),
    "data-sdv-frame": "1",
  });
}

function mark(
  kind: "logo" | "headshot",
  column: string,
  o: VisxMarkOptions | VisxHeadshotOptions,
): MarkRenderer {
  const h = checkSize(o.size ?? 24);
  const alpha = checkAlpha(o.alpha ?? 1);
  return ({ x, y, datum }) => {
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
    return image(
      p,
      kind,
      placedName(p, o.league, raw),
      { x: cx - w / 2, y: cy - h / 2, cx, cy },
      h,
      alpha,
      o.embed,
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
 * A player's ESPN headshot centred on a point, for each datum: `size` px tall (default 24), the aspect ESPN serves
 * (600:436). An id with no headshot draws nothing and warns once.
 */
export function headshotMark(o: VisxHeadshotOptions): MarkRenderer {
  return mark("headshot", o.player, o);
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
  const side = o.orientation ?? "bottom";
  return (props) => {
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
    if (p === undefined) {
      const anchor = side === "left" ? "end" : side === "right" ? "start" : "middle";
      const dy = side === "bottom" ? "0.71em" : side === "top" ? "0" : "0.355em";
      return createElement(
        "text",
        { x, y, textAnchor: anchor, dy, fill: props.fill ?? "#666" },
        String(value ?? ""),
      );
    }
    const w = h * aspect(p);
    const at =
      side === "left"
        ? { x: x - w, y: y - h / 2 }
        : side === "right"
          ? { x, y: y - h / 2 }
          : side === "top"
            ? { x: x - w / 2, y: y - h }
            : { x: x - w / 2, y };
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
   * The chart's background. A colour under 3:1 contrast against it gives way to the team's other colour, or is
   * lightened (on a dark background) or darkened until it reads, and one too close to an earlier team's takes the
   * team's other colour or a nearby one that tells the two apart.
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
