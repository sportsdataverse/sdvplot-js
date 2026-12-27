import type { BaseType, Selection } from "d3";
import { type FaceOptions, isFace, roundImage } from "../_face.js";

export type { FaceOptions };

/** Turn `appendHeadshots`' images into circular faces in place. */
export function clipFaces<D>(g: Selection<SVGGElement, D, BaseType, unknown>, o: FaceOptions): void {
  if (!isFace(o)) return;
  for (const img of g.selectAll<SVGImageElement, unknown>("image").nodes()) roundImage(img, o);
}
