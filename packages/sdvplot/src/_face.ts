/** Round headshots (`clip: "circle"`), what every adapter shares: the options, the geometry and the one-picture form. */
import { contentId } from "./content-id.js";
import { InputError } from "./errors.js";
import type { Placement } from "./placement.js";

/** Round headshots: `clip: "circle"`, with an optional ring and a tint behind the photo. */
export interface FaceOptions {
  /**
   * `"circle"`: the headshot inside a circle as tall as the headshot would be. The photo is drawn 1.15 circles tall,
   * so the head fills the circle. Default: the whole photo. Plotly, Vega-Lite and G2 draw an image from its URL alone,
   * so there it needs `embed` too: the round picture is made from the photo's own data.
   */
  clip?: "circle";
  /** Ring colour (e.g. the team colour), or a function of the player id. Read only with `clip`. Default none. */
  ring?: string | ((id: string) => string);
  /**
   * A disc behind the photo at 0.35 opacity, or a function of the player id. Read only with `clip`. Default none.
   */
  placeholder?: string | ((id: string) => string);
}

/** True when the options ask for round headshots; any `clip` but "circle" throws. */
export function isFace(o: { clip?: unknown }): boolean {
  if (o.clip === undefined) return false;
  if (o.clip !== "circle")
    throw new InputError(`clip must be "circle" (or left out), got ${JSON.stringify(o.clip)}`);
  return true;
}
export const pickColor = (c: FaceOptions["ring"], id: string): string | undefined =>
  typeof c === "function" ? c(id) : c;

/** A round headshot: the circle, and the photo's box (2.3 R tall, its top 1.05 R above the centre). */
export interface FaceShape {
  cx: number;
  cy: number;
  r: number;
  x: number;
  y: number;
  width: number;
  height: number;
}
export const PLACEHOLDER_OPACITY = 0.35;
/** The ring's width where a face is laid out in px (it straddles the circle's edge). */
export const RING_PX = 1.5;
/** The ring's width as a fraction of the circle's diameter, where a face is one picture (it sits inside the edge). */
export const RING = 0.03;

export function faceShape(cx: number, cy: number, diameter: number, aspect: number): FaceShape {
  const r = diameter / 2;
  const height = 2.3 * r;
  const width = height * aspect;
  return { cx, cy, r, x: cx - width / 2, y: cy - 1.05 * r, width, height };
}
/** The id of a face's `<clipPath>`: a function of what it clips, so server and client markup agree. */
export const faceClipId = (id: string, s: FaceShape): string =>
  contentId("sdv-face", `${id}|${s.cx}|${s.cy}|${s.r}`);

const escapeAttr = (s: string): string => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const n = (v: number): string => String(Math.round(v * 1e3) / 1e3);

/** A face as SVG markup in a 100 by 100 box: the tint, the photo clipped to the circle, the ring inside its edge. */
export function faceMarkup(href: string, id: string, aspect: number, o: FaceOptions, clipId: string): string {
  const s = faceShape(50, 50, 100, aspect);
  const tint = pickColor(o.placeholder, id);
  const ring = pickColor(o.ring, id);
  const w = 100 * RING;
  return [
    `<clipPath id="${escapeAttr(clipId)}"><circle cx="50" cy="50" r="50"/></clipPath>`,
    tint === undefined
      ? ""
      : `<circle cx="50" cy="50" r="50" fill="${escapeAttr(tint)}" fill-opacity="${PLACEHOLDER_OPACITY}"/>`,
    `<image href="${escapeAttr(href)}" x="${n(s.x)}" y="${n(s.y)}" width="${n(s.width)}" height="${n(s.height)}" preserveAspectRatio="xMidYMid meet" clip-path="url(#${escapeAttr(clipId)})"/>`,
    ring === undefined
      ? ""
      : `<circle cx="50" cy="50" r="${n(50 - w / 2)}" fill="none" stroke="${escapeAttr(ring)}" stroke-width="${n(w)}"/>`,
  ].join("");
}
/** A face as one square picture, an SVG data URI around the photo's own data URI (an SVG image loads nothing else). */
export function faceUri(photo: string, id: string, aspect: number, o: FaceOptions): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 100 100">${faceMarkup(photo, id, aspect, o, "c")}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
/**
 * The placements as round pictures, for the libraries that draw an image from its URL alone: each `url` a `faceUri` of
 * its photo in `embed`, each aspect 1. A photo missing from `embed` throws.
 */
export function facePlacements(
  ps: readonly Placement[],
  o: FaceOptions & { embed?: ReadonlyMap<string, string> },
): Placement[] {
  if (!isFace(o)) return [...ps];
  return ps.map((p) => {
    if (p.mark !== null) return p; // a logo or wordmark
    const photo = o.embed?.get(p.url);
    if (photo === undefined)
      throw new InputError(
        `clip: "circle" draws each headshot as one round picture here, so it needs the photo's own data: pass embed: await embedSources(urls), the urls from headshotUrl. Missing: ${p.url}`,
      );
    return { ...p, url: faceUri(photo, p.id, p.aspect ?? 1, o), aspect: 1 };
  });
}

const NS = "http://www.w3.org/2000/svg";
/** Turn a drawn `<image>` (x, y, width and height set) into a face in place: its clipPath, tint and ring beside it. */
export function roundImage(
  img: Element,
  o: FaceOptions,
  id: string = img.getAttribute("data-sdv-id") ?? "",
): void {
  const doc = img.ownerDocument;
  const w = Number(img.getAttribute("width"));
  const h = Number(img.getAttribute("height"));
  const s = faceShape(
    Number(img.getAttribute("x")) + w / 2,
    Number(img.getAttribute("y")) + h / 2,
    h,
    h > 0 ? w / h : 0,
  );
  for (const k of ["x", "y", "width", "height"] as const) img.setAttribute(k, String(s[k]));
  const clipId = faceClipId(id, s);
  const clip = doc.createElementNS(NS, "clipPath");
  clip.setAttribute("id", clipId);
  const disc = doc.createElementNS(NS, "circle");
  disc.setAttribute("cx", String(s.cx));
  disc.setAttribute("cy", String(s.cy));
  disc.setAttribute("r", String(s.r));
  clip.appendChild(disc);
  img.setAttribute("clip-path", `url(#${clipId})`);
  img.before(clip);
  // the tint and the ring follow the image: its opacity, its rotation, and its link id, by which a highlight dims it
  const beside = (): Element => {
    const c = disc.cloneNode() as Element;
    for (const k of ["opacity", "transform", "transform-origin", "data-sdv-id"]) {
      const v = img.getAttribute(k);
      if (v !== null) c.setAttribute(k, v);
    }
    return c;
  };
  const tint = pickColor(o.placeholder, id);
  if (tint !== undefined) {
    const c = beside();
    c.setAttribute("fill", tint);
    c.setAttribute("fill-opacity", String(PLACEHOLDER_OPACITY));
    img.before(c);
  }
  const ring = pickColor(o.ring, id);
  if (ring !== undefined) {
    const c = beside();
    c.setAttribute("fill", "none");
    c.setAttribute("stroke", ring);
    c.setAttribute("stroke-width", String(RING_PX));
    img.after(c);
  }
}
