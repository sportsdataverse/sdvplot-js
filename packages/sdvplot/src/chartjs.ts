/**
 * Chart.js 4 helpers: team logo / wordmark / headshot point styles, axis-tick logos, faint logo watermarks, team
 * colours and a sporty surface background. `chart.js` is a type-only import (optional peer, 4.4 or later): everything
 * here is a dataset option or a plugin object, so Svelte, Astro, React or plain scripts pass it to `new Chart(...)`
 * unchanged.
 * The sporty court background lives in `sdvplot/chartjs/surface`, so this entry never needs `@sportsdataverse/sporty`.
 * Call after `loadLeague(league)` / `preloadAll()`; point styles and plugins need a DOM (build them client-side) unless
 * given `loadImage`, which in Node is `@napi-rs/canvas`'s.
 */
import type { Chart, Plugin, PointStyle, Scale, Tick } from "chart.js";
import { type FaceOptions, PLACEHOLDER_OPACITY, RING_PX, faceShape, isFace, pickColor } from "./_face.js";
import { colorPalette } from "./_web.js";
import { teamColorsSync } from "./colors.js";
import { contrast, hex6, onColor } from "./contrast.js";
import { InputError, UnsupportedTargetError, warn } from "./errors.js";
import type { EspnHeadshotLeague } from "./headshots.js";
import { type Kind, type PlaceOptions, checkAlpha, placeSync } from "./placement.js";
import type { Value } from "./resolve.js";
import type { HeadshotIdSystem, IdSystem, League, SeasonInput, Variant, Which } from "./types.js";

export interface PointOptions {
  league: League;
  /** Half the image height in px; also the dataset's `pointRadius` (hit area). Default 12. */
  radius?: number;
  season?: SeasonInput | readonly SeasonInput[];
  variant?: Variant;
  idSystem?: IdSystem;
  /** What an unresolved value draws: `"text"` (its own label, the default) or any Chart.js point style. */
  fallback?: PointStyle | "text";
  /** The chart's background colour, so the text fallback reads on it (default white, or black with `variant: "dark"`). */
  background?: string;
  /**
   * Loads each image instead of a DOM image element, so this also runs in Node: pass `@napi-rs/canvas`'s `loadImage`.
   * See {@link ImageLike}.
   */
  loadImage?: (url: string) => Promise<ImageLike>;
}
export interface HeadshotPointOptions extends FaceOptions {
  league: EspnHeadshotLeague;
  radius?: number;
  idSystem?: HeadshotIdSystem;
  fallback?: PointStyle | "text";
  /** The chart's background colour, so the text fallback reads on it (default white). */
  background?: string;
  /**
   * Loads each image instead of a DOM image element, so this also runs in Node: pass `@napi-rs/canvas`'s `loadImage`.
   * See {@link ImageLike}.
   */
  loadImage?: (url: string) => Promise<ImageLike>;
  /**
   * Makes the canvas each `clip: "circle"` headshot is drawn on, for Node: pass `@napi-rs/canvas`'s `createCanvas`.
   * Default: a DOM canvas element.
   */
  createCanvas?: (width: number, height: number) => ImageLike & { getContext(kind: "2d"): unknown };
}
/** Spread into a scatter / bubble / line dataset: one style per data point, in data order. */
export interface PointStyles {
  pointStyle: PointStyle[];
  pointRadius: number;
}

/**
 * An image a `loadImage` option resolves: anything the chart's 2D context can `drawImage`, such as `@napi-rs/canvas`'s
 * `Image` in Node or an `HTMLImageElement` in the browser. `loadImage` is called once per URL and drawn size, and the
 * image's `width` and `height` are then set to that size (Chart.js draws an image point style at its own size), so
 * resolve a new image on every call, as `@napi-rs/canvas`'s `loadImage` does.
 */
export interface ImageLike {
  readonly width: number;
  readonly height: number;
}

function needDom(what: string): Document {
  if (typeof document === "undefined")
    throw new UnsupportedTargetError(
      `${what} needs a DOM: build it in the browser (onMount, $effect, an Astro client:only island), not during SSR`,
    );
  return document;
}
function checkSize(size: number, what: string): number {
  if (!(Number.isFinite(size) && size > 0))
    throw new InputError(`${what} is an image height in px > 0, got ${size}`);
  return size;
}
// ponytail: unbounded cache keyed by size + url; a page holds a few hundred marks at most.
const images = new Map<string, HTMLImageElement>();
function image(url: string, h: number, aspect: number): HTMLImageElement {
  const w = Math.round(h * aspect);
  const key = `${w}x${h} ${url}`;
  let img = images.get(key);
  if (img === undefined) {
    img = needDom("an image point style").createElement("img");
    img.width = w; // Chart.js draws an image point style at the element's own width x height
    img.height = h;
    img.crossOrigin = "anonymous"; // keeps chart.toBase64Image() usable
    img.src = url;
    images.set(key, img);
  }
  return img;
}
type LoadImage = (url: string) => Promise<ImageLike>;
/** A `loadImage` image at its drawn size: `img` is undefined while it loads and null if it failed. */
class Loading {
  img: ImageLike | null | undefined = undefined;
  /** Point-style slots to fill, then charts to redraw, all in the first reaction to the loader's promise. */
  readonly slots: [PointStyle[], number][] = [];
  readonly on = new Set<() => void>();
  constructor(
    readonly width: number,
    readonly height: number,
  ) {}
}
type Mark = HTMLImageElement | Loading;
/** The size each loaded image was set to, to catch a loader that hands the same image out for two sizes. */
const sizes = new WeakMap<object, { width: number; height: number }>();
const DRAWN = ["[object HTMLImageElement]", "[object HTMLCanvasElement]"];
/** Chart.js draws a point-style image at its own width x height, and only one that stringifies as a DOM image or canvas. */
function sized(img: ImageLike, w: number, h: number): ImageLike | null {
  const was = sizes.get(img);
  if (was !== undefined && (was.width !== w || was.height !== h)) {
    warn(
      "chartjs:loadImage:shared",
      "loadImage returned an image already sized for another drawn size, so that use is not drawn: loadImage must return a fresh image per call (wrap a cache so each call returns a new image)",
    );
    return null;
  }
  const own = (value: unknown): PropertyDescriptor => ({ value, writable: true, configurable: true });
  const tag: PropertyDescriptorMap = DRAWN.includes(String(img)) ? {} : { toString: own(() => DRAWN[0]) };
  try {
    Object.defineProperties(img, { width: own(w), height: own(h), ...tag });
  } catch (e) {
    warn(
      "chartjs:loadImage:unsizable",
      `loadImage returned an image that cannot be sized (${String(e)}), so it is not drawn`,
    );
    return null;
  }
  sizes.set(img, { width: w, height: h });
  return img;
}
// ponytail: unbounded like `images`; per loader, so two loaders never share an image.
const loads = new WeakMap<LoadImage, Map<string, Loading>>();
function loading(
  load: LoadImage,
  url: string,
  h: number,
  aspect: number,
  finish: (img: ImageLike) => ImageLike = (img) => img,
  variant = "",
): Loading {
  const w = Math.round(h * aspect);
  const key = `${w}x${h}${variant} ${url}`;
  const byKey = loads.get(load) ?? new Map<string, Loading>();
  loads.set(load, byKey);
  let m = byKey.get(key);
  if (m === undefined) {
    const it = new Loading(w, h);
    // everything runs here, in the promise's first reaction, so a caller awaiting the same promises sees it all done
    const land = (img: ImageLike | null): void => {
      it.img = img;
      if (img !== null) for (const [styles, i] of it.slots) styles[i] = img as unknown as PointStyle;
      it.slots.length = 0;
      const redraws = [...it.on];
      it.on.clear();
      for (const f of redraws) f();
    };
    const failed = (e: unknown): void => {
      warn(
        `chartjs:loadImage:${url}`,
        `${load === domLoad ? "the image" : "loadImage"} failed for ${url} (${String(e)}), so it is not drawn`,
      );
      land(null);
    };
    void load(url).then((img) => {
      let done: ImageLike;
      try {
        done = finish(img);
      } catch (e) {
        return failed(e);
      }
      land(sized(done, w, h));
    }, failed);
    m = it;
    byKey.set(key, m);
  }
  return m;
}
/** Game on Paper's light-theme or dark-theme canvas text colour, whichever reads better on `background`. */
function textInk(background: string): string {
  return contrast("#555555", background) >= contrast("#e8e6e3", background) ? "#555555" : "#e8e6e3";
}
function textStyle(label: string, h: number, ink: string): HTMLCanvasElement | "circle" {
  // ponytail: Node (only reachable with loadImage) has no canvas to letter the label on, so it draws a circle
  if (typeof document === "undefined") return "circle";
  const c = document.createElement("canvas");
  const g = c.getContext("2d");
  if (g === null) return "circle";
  const font = `bold ${Math.round(h * 0.45)}px sans-serif`;
  g.font = font;
  c.width = Math.max(h, Math.ceil(g.measureText(label).width) + 4);
  c.height = h;
  g.font = font; // resizing a canvas resets its context
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = ink;
  g.fillText(label, c.width / 2, h / 2);
  return c;
}
const domLoad: LoadImage = (url) =>
  new Promise((resolve, reject) => {
    const img = needDom("an image point style").createElement("img");
    img.crossOrigin = "anonymous"; // the photo is drawn on a canvas, which must stay readable
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("the image did not load"));
    img.src = url;
  });
/** Drawn this many times larger than shown, so a round headshot stays sharp on a high-density screen. */
const DENSITY = 3;
/** A round headshot's colours as they were when it was asked for, and what makes its canvas. */
interface Face {
  tint: string | undefined;
  ring: string | undefined;
  createCanvas: HeadshotPointOptions["createCanvas"];
}
/** A number for each `createCanvas` given, so a picture one factory could not draw is not another's. */
const factories = new WeakMap<object, number>();
let factoryCount = 0;
function factoryId(make: object | undefined): number {
  if (make === undefined) return 0;
  const id = factories.get(make) ?? ++factoryCount;
  factories.set(make, id);
  return id;
}
/** The photo on a canvas of its own, clipped to a circle `d` px across, over its tint and under its ring. */
function roundCanvas(photo: ImageLike, d: number, aspect: number, o: Face): ImageLike {
  const make =
    o.createCanvas ??
    ((w: number, h: number) =>
      Object.assign(needDom('clip: "circle"').createElement("canvas"), { width: w, height: h }));
  const px = d * DENSITY;
  const canvas = make(px, px);
  const g = canvas.getContext("2d") as CanvasRenderingContext2D | null;
  if (g === null) throw new Error("the canvas has no 2D context");
  const s = faceShape(px / 2, px / 2, px, aspect);
  const { tint, ring } = o;
  const circle = (r: number): void => {
    g.beginPath();
    g.arc(s.cx, s.cy, r, 0, 2 * Math.PI);
  };
  if (tint !== undefined) {
    circle(s.r);
    g.globalAlpha = PLACEHOLDER_OPACITY;
    g.fillStyle = tint;
    g.fill();
    g.globalAlpha = 1;
  }
  g.save();
  circle(s.r);
  g.clip();
  g.drawImage(photo as CanvasImageSource, s.x, s.y, s.width, s.height);
  g.restore();
  if (ring !== undefined) {
    g.lineWidth = Math.min(RING_PX * DENSITY, s.r); // a tiny circle has no room for the whole ring
    circle(s.r - g.lineWidth / 2);
    g.strokeStyle = ring;
    g.stroke();
  }
  return canvas;
}
/** One image per resolvable value at `h` px tall, indexed like `values` (gaps where nothing can be drawn); warns once per call. */
function imagesFor(
  values: readonly Value[],
  h: number,
  place: PlaceOptions,
  load: LoadImage | undefined,
  face?: HeadshotPointOptions,
): (Mark | undefined)[] {
  const out = new Array<Mark | undefined>(values.length);
  // The row index as x keeps data order; placeSync drops what it cannot draw and warns once per call.
  const idx = values.map((_, i) => i);
  const round = face !== undefined && isFace(face);
  if (round && face.createCanvas === undefined && typeof document === "undefined")
    throw new InputError('clip: "circle" without a DOM needs createCanvas: pass @napi-rs/canvas\'s');
  for (const p of placeSync(idx, idx, values, place)) {
    if (round) {
      const f: Face = {
        tint: pickColor(face.placeholder, p.id),
        ring: pickColor(face.ring, p.id),
        createCanvas: face.createCanvas,
      };
      const finish = (img: ImageLike): ImageLike => roundCanvas(img, h, p.aspect ?? 1, f);
      const look = ` circle|${f.tint}|${f.ring}|${factoryId(f.createCanvas)}`;
      out[p.index] = loading(load ?? domLoad, p.url, h, 1, finish, look);
      continue;
    }
    out[p.index] =
      load === undefined ? image(p.url, h, p.aspect ?? 1) : loading(load, p.url, h, p.aspect ?? 1);
  }
  return out;
}
/** The point-style arrays still waiting on a `loadImage` image, for `pointImages` to refresh. */
const pending = new WeakMap<object, Loading[]>();
function points(
  values: readonly Value[],
  kind: Kind,
  radius: number | undefined,
  fallback: PointStyle | "text" | undefined,
  background: string | undefined,
  place: PlaceOptions,
  load: LoadImage | undefined,
  face?: HeadshotPointOptions,
): PointStyles {
  if (load === undefined) needDom("point styles"); // before resolving, so SSR fails without a resolve warning
  const r = radius ?? 12;
  if (!(Number.isFinite(r) && r > 0))
    throw new InputError(`radius is a point radius in px > 0, got ${String(radius)}`);
  const ink = textInk(background ?? (place.variant === "dark" ? "#000000" : "#ffffff")); // a bad colour throws here
  const styles = new Array<PointStyle>(values.length);
  const waiting: Loading[] = [];
  imagesFor(values, 2 * r, { ...place, kind }, load, face).forEach((m, i) => {
    if (m === undefined) return;
    if (!(m instanceof Loading)) {
      styles[i] = m;
      return;
    }
    // until it lands the slot draws nothing, as a loading image does; Chart.js re-reads the array on update
    styles[i] = (m.img ?? false) as PointStyle;
    if (m.img !== undefined) return;
    m.slots.push([styles, i]);
    waiting.push(m);
  });
  if (waiting.length > 0) pending.set(styles, waiting);
  for (let i = 0; i < values.length; i++)
    styles[i] ??=
      fallback === undefined || fallback === "text"
        ? textStyle(String(values[i] ?? ""), 2 * r, ink)
        : fallback;
  return { pointStyle: styles, pointRadius: r };
}
function teamPoints(teams: readonly Value[], kind: "logo" | "wordmark", o: PointOptions): PointStyles {
  const { league, radius, fallback, background, loadImage, ...rest } = o;
  return points(teams, kind, radius, fallback, background, { league, ...rest }, loadImage);
}
/** Team logos as point styles: `{ data, ...logoPoints(teams, { league: "nfl", radius: 12 }) }`. Add `pointImages` to `plugins`. */
export function logoPoints(teams: readonly Value[], o: PointOptions): PointStyles {
  return teamPoints(teams, "logo", o);
}
/** As `logoPoints`, with wordmarks. */
export function wordmarkPoints(teams: readonly Value[], o: PointOptions): PointStyles {
  return teamPoints(teams, "wordmark", o);
}
/**
 * ESPN player headshots as point styles; `idSystem: "gsis"` needs `loadGsis()` first. With `clip: "circle"` each is a
 * round picture drawn here once its photo loads, when `pointImages` redraws the chart; in Node give `createCanvas` with
 * `loadImage`.
 */
export function headshotPoints(players: readonly Value[], o: HeadshotPointOptions): PointStyles {
  return points(
    players,
    "headshot",
    o.radius,
    o.fallback,
    o.background,
    { league: o.league, idSystem: o.idSystem ?? "espn" },
    o.loadImage,
    o,
  );
}

type Redraws = { redraw: () => void; refresh: () => void; stop: AbortController };
const redraws = new WeakMap<Chart, Redraws>();
const isImage = (v: unknown): v is HTMLImageElement =>
  Object.prototype.toString.call(v) === "[object HTMLImageElement]"; // Chart.js's own test (drawPointLegend)
function redrawsOf(chart: Chart): Redraws {
  let r = redraws.get(chart);
  if (r === undefined) {
    r = {
      redraw: () => {
        if (chart.ctx) chart.draw(); // null once destroyed
      },
      refresh: () => {
        if (chart.ctx) chart.update("none"); // re-reads the point styles, which a draw does not
      },
      stop: new AbortController(),
    };
    redraws.set(chart, r);
  }
  return r;
}
/** Redraw `chart` once `img` loads; one listener per (image, chart) because addEventListener ignores a repeat. */
function redrawOnLoad(chart: Chart, img: HTMLImageElement): void {
  if (img.complete) return;
  const r = redrawsOf(chart);
  img.addEventListener("load", r.redraw, { once: true, signal: r.stop.signal });
}
/** As `redrawOnLoad`, for a `loadImage` image still loading; the same per-chart abort drops it on destroy. */
function redrawOnLanding(chart: Chart, m: Loading, how: "redraw" | "refresh"): void {
  const r = redrawsOf(chart);
  const f = r[how];
  if (m.on.has(f)) return;
  m.on.add(f);
  r.stop.signal.addEventListener("abort", () => m.on.delete(f), { once: true });
}
/** The image to paint now, or undefined with a redraw arranged for when it loads (a broken image is skipped). */
function paint(chart: Chart, m: Mark | undefined): HTMLImageElement | undefined {
  if (m === undefined) return undefined;
  if (m instanceof Loading) {
    if (m.img === undefined) redrawOnLanding(chart, m, "redraw");
    return (m.img ?? undefined) as HTMLImageElement | undefined; // drawImage takes it as one; only its size is read
  }
  if (!m.complete || m.naturalWidth === 0) {
    redrawOnLoad(chart, m);
    return undefined;
  }
  return m;
}
/** `afterDestroy`: drop the chart's pending load listeners, so a late (or never-loading) image cannot hold or redraw it. */
function forget(chart: Chart): void {
  redraws.get(chart)?.stop.abort();
  redraws.delete(chart);
}
/** Redraws the chart as each image point style finishes loading (Chart.js does not watch them). */
export const pointImages: Plugin = {
  id: "sdvplotPointImages",
  afterDestroy: forget,
  afterDraw(chart) {
    for (const ds of chart.data.datasets) {
      const s = (ds as { pointStyle?: unknown }).pointStyle;
      for (const v of Array.isArray(s) ? s : [s]) if (isImage(v)) redrawOnLoad(chart, v);
      for (const m of (Array.isArray(s) && pending.get(s)) || [])
        if (m.img === undefined) redrawOnLanding(chart, m, "refresh");
    }
  },
};

export interface TeamColorOptions {
  which?: Which;
  season?: SeasonInput;
  idSystem?: IdSystem;
  /** Opacity in [0, 1]; below 1 the colour is written `rgba(r, g, b, a)`. */
  alpha?: number;
  /** The colour of an unresolved team (default `#808080`). */
  fallback?: string;
  /** Return black or white, whichever reads on the team colour (labels, point borders). */
  onColor?: boolean;
}
export type ColorsFor<T> = T extends readonly Value[] ? string[] : string;
/** Team colour(s) for `backgroundColor` / `borderColor`: one team gives one string, an array gives one per team. */
export function teamColor<T extends Value | readonly Value[]>(
  teams: T,
  league: League,
  o: TeamColorOptions = {},
): ColorsFor<T> {
  const { alpha = 1, fallback = "#808080", onColor: ink = false, ...co } = o;
  const a = checkAlpha(alpha);
  const paint = (c: unknown): string => {
    const hex = hex6(typeof c === "string" ? c : fallback, { dropAlpha: true });
    if (ink) return onColor(hex);
    if (a === 1) return hex;
    const n = Number.parseInt(hex.slice(1), 16);
    return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
  };
  const got: unknown = teamColorsSync(league, teams, co);
  return (Array.isArray(got) ? got.map(paint) : paint(got)) as ColorsFor<T>;
}
/** `teamColorPalette` options. */
export interface ChartjsColorOptions {
  which?: Which;
  season?: SeasonInput;
  idSystem?: IdSystem;
  /** The colour of an unresolved team. Default "#808080". A hex colour when `background` is given. */
  fallback?: string;
  /**
   * The chart's background, as an opaque hex colour (`#181a1b` or `#000`; a CSS colour name or `rgb()` throws).
   * Given, a team colour under 3:1 contrast against it is swapped for the team's other
   * colour, else moved towards white (on a dark background) or black (a light one) until it reads: dark mode. A
   * colour that would then sit too close to an earlier team's (CIE76 ΔE under 20) takes the team's other colour, or
   * the nearest colour to its own that is distinct and still reads; failing that it is kept, with one warning.
   */
  background?: string;
}
/**
 * One colour per team, in order, for `backgroundColor` / `borderColor`. With `background`, every colour keeps 3:1
 * contrast against it (dark mode) and stays distinct from the others, as every sdvplot adapter's `teamColorPalette`.
 *
 * @example
 * ```ts
 * import { loadLeague } from "@sportsdataverse/sdvplot";
 * import { teamColorPalette } from "@sportsdataverse/sdvplot/chartjs";
 *
 * await loadLeague("nfl");
 * teamColorPalette("nfl", ["KC", "LAC", "DEN", "LV"], { background: "#181a1b" });
 * ```
 */
export function teamColorPalette(
  league: League,
  teams: readonly unknown[],
  o: ChartjsColorOptions = {},
): string[] {
  return colorPalette(league, teams, o);
}
/** `teamColor` at 0.2 opacity by default: the fill under a radar or area dataset. */
export function teamFill<T extends Value | readonly Value[]>(
  teams: T,
  league: League,
  o: TeamColorOptions = {},
): ColorsFor<T> {
  return teamColor(teams, league, { alpha: 0.2, ...o });
}

export interface AxisLogoOptions {
  league: League;
  /** Image height in px (default 24); the width follows the mark's aspect. */
  size?: number;
  season?: SeasonInput;
  variant?: Variant;
  markType?: "logo" | "wordmark";
  idSystem?: IdSystem;
  /** The category scale's id (default: the axis letter). */
  scaleId?: string;
  /**
   * Loads each image instead of a DOM image element, so this also runs in Node: pass `@napi-rs/canvas`'s `loadImage`.
   * See {@link ImageLike}.
   */
  loadImage?: (url: string) => Promise<ImageLike>;
}
type TickCallback = (this: Scale, value: number | string, index: number, ticks: Tick[]) => unknown;
/**
 * Swap a category axis's tick labels for team logos: resolved labels are painted as images (after the datasets, under
 * the tooltip) and their text is blanked; unresolved labels keep their text, with one warning per distinct label set
 * Any other scale type is left as it is, with one warning.
 */
export function axisLogos(axis: "x" | "y", o: AxisLogoOptions): Plugin {
  if (axis !== "x" && axis !== "y")
    throw new InputError(`axis must be "x" or "y", got ${JSON.stringify(axis)}`);
  const { league, size = 24, markType = "logo", scaleId = axis, loadImage, ...rest } = o;
  checkSize(size, "size");
  const byChart = new WeakMap<Chart, { m: Map<string, Mark>; band: number }>();
  const bases = new WeakMap<TickCallback, number>(); // each wired callback -> the padding it was wired over
  return {
    id: `sdvplotAxisLogos${axis.toUpperCase()}`,
    afterDestroy: forget,
    beforeUpdate(chart) {
      // Chart.js merges options.scales into a fresh copy on every update (and `chart.options = next` replaces it), so
      // the tick wiring is (re)applied to that copy here, once per copy: never in beforeInit, never the caller's object.
      const conf = chart.config as unknown as {
        options: {
          scales?: Record<string, { type?: string; ticks?: { callback?: TickCallback; padding?: number } }>;
        };
      };
      const scale = conf.options.scales?.[scaleId];
      if (scale?.type !== "category") {
        byChart.delete(chart);
        warn(
          `chartjs:axisLogos:${scaleId}`,
          `axisLogos needs a category scale; scale ${JSON.stringify(scaleId)} is ${scale?.type ?? "missing"}, so its ticks are left as they are`,
        );
        return;
      }
      const labels = (chart.data.labels ?? []).map(String);
      const m = new Map<string, Mark>();
      imagesFor(labels, size, { league, kind: markType, ...rest }, loadImage).forEach((img, i) => {
        if (img !== undefined) m.set(labels[i] ?? "", img);
      });
      // the band the images fill: their height on x, the widest mark on y (a wordmark is several times its height)
      const band = axis === "y" ? Math.max(size, ...[...m.values()].map((img) => img.width)) : size;
      byChart.set(chart, { m, band });
      scale.ticks ??= {};
      const ticks = scale.ticks;
      const user = ticks.callback;
      let base = user === undefined ? undefined : bases.get(user);
      if (base === undefined) {
        base = ticks.padding ?? 3; // 3 = Chart.js's default padding
        const callback: TickCallback = function (this: Scale, value, index, all) {
          const label = this.getLabelForValue(Number(value));
          if (byChart.get(chart)?.m.has(label)) return "";
          return user === undefined ? label : user.call(this, value, index, all);
        };
        bases.set(callback, base);
        ticks.callback = callback;
      }
      ticks.padding = base + band;
    },
    afterDatasetsDraw(chart) {
      const scale = chart.scales[scaleId];
      const got = byChart.get(chart);
      if (scale === undefined || got === undefined) return;
      const { m, band } = got;
      // resolved options: Chart.js has filled every default by draw time
      const { grid, ticks } = scale.options as unknown as {
        grid: { display: boolean; drawTicks: boolean; tickLength: number };
        ticks: { padding: number };
      };
      const gap = (grid.display && grid.drawTicks ? grid.tickLength : 0) + ticks.padding - band;
      scale.ticks.forEach((t, i) => {
        const img = paint(chart, m.get(scale.getLabelForValue(t.value)));
        if (img === undefined) return;
        const at = scale.getPixelForTick(i);
        const { width: w, height: h } = img;
        const x =
          axis === "y" ? (scale.position === "right" ? scale.left + gap : scale.right - gap - w) : at - w / 2;
        const y =
          axis === "x" ? (scale.position === "top" ? scale.bottom - gap - h : scale.top + gap) : at - h / 2;
        chart.ctx.drawImage(img, x, y, w, h);
      });
    },
  };
}

export interface WatermarkOptions {
  league: League;
  /** Image height in px (default 75, Game on Paper's win-probability chart); the width follows the mark's aspect. */
  size?: number;
  /** Opacity of the watermarks (default 0.4). */
  alpha?: number;
  /** Gap in px from the chart area's left edge and from its top / bottom (default 8). */
  inset?: number;
  season?: SeasonInput | readonly SeasonInput[];
  variant?: Variant;
  idSystem?: IdSystem;
  /**
   * Loads each image instead of a DOM image element, so this also runs in Node: pass `@napi-rs/canvas`'s `loadImage`.
   * See {@link ImageLike}.
   */
  loadImage?: (url: string) => Promise<ImageLike>;
}
/**
 * Faint team logos behind the datasets (Game on Paper's win-probability chart): the first team sits top-left of the
 * chart area, the last bottom-left, any between spaced evenly down the left edge, so pass `[home, away]` under a home
 * win-probability line. Unknown teams are skipped with one warning per call; `variant: "dark"` falls back to a
 * light mark by polarity, so no `onerror` retry is needed.
 */
export function logoWatermarks(teams: readonly Value[], o: WatermarkOptions): Plugin {
  if (o.loadImage === undefined) needDom("logo watermarks"); // before resolving, so SSR fails without a resolve warning
  const { league, size = 75, alpha = 0.4, inset = 8, loadImage, ...rest } = o;
  checkSize(size, "size");
  const a = checkAlpha(alpha);
  const imgs = imagesFor(teams, size, { league, kind: "logo", ...rest }, loadImage);
  const n = imgs.length;
  return {
    id: "sdvplotLogoWatermarks",
    afterDestroy: forget,
    beforeDatasetsDraw(chart) {
      const { ctx, chartArea: ar } = chart;
      if (!ar) return; // a draw before the first layout
      ctx.save();
      ctx.globalAlpha = a;
      imgs.forEach((m, i) => {
        const img = paint(chart, m);
        if (img === undefined) return;
        const t = n > 1 ? i / (n - 1) : 0;
        const y = ar.top + inset + t * (ar.bottom - ar.top - 2 * inset - img.height);
        ctx.drawImage(img, ar.left + inset, y, img.width, img.height);
      });
      ctx.restore();
    },
  };
}
