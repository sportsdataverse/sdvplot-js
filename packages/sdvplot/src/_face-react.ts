/** Round headshots for the adapters that return React elements (visx, Recharts, MUI). */
import { type ReactElement, type SVGProps, cloneElement, createElement } from "react";
import {
  type FaceOptions,
  PLACEHOLDER_OPACITY,
  RING_PX,
  faceClipId,
  faceShape,
  isFace,
  pickColor,
} from "./_face.js";

/**
 * An `<image>` element as drawn, or with `clip: "circle"` a `<g>` holding it clipped to its circle, over the tint and
 * under the ring. `outer` (a key, an opacity, event handlers) goes on whichever element is outermost.
 */
export function withFace(
  image: ReactElement<SVGProps<SVGImageElement>>,
  id: string,
  o: FaceOptions,
  outer: Record<string, unknown>,
): ReactElement {
  if (!isFace(o)) return cloneElement(image, outer);
  const [x = 0, y = 0, width = 0, height = 0] = [
    image.props.x,
    image.props.y,
    image.props.width,
    image.props.height,
  ].map(Number);
  const s = faceShape(x + width / 2, y + height / 2, height, width / height);
  const clipId = faceClipId(id, s);
  const at = { cx: s.cx, cy: s.cy, r: s.r };
  const beside = { ...at, "data-sdv-id": id }; // a highlight dims by link id: the tint and ring with the photo
  const tint = pickColor(o.placeholder, id);
  const ring = pickColor(o.ring, id);
  return createElement(
    "g",
    outer,
    createElement("clipPath", { id: clipId }, createElement("circle", at)),
    tint === undefined
      ? null
      : createElement("circle", { ...beside, fill: tint, fillOpacity: PLACEHOLDER_OPACITY }),
    cloneElement(image, {
      x: s.x,
      y: s.y,
      width: s.width,
      height: s.height,
      clipPath: `url(#${clipId})`,
    }),
    ring === undefined
      ? null
      : createElement("circle", { ...beside, fill: "none", stroke: ring, strokeWidth: RING_PX }),
  );
}
