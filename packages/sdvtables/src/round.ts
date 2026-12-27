/** Round headshots (`clip: "circle"`) in table cells: the photo cropped by CSS, the way sdvplot's `<Headshot>` does. */
import { TableSpecError } from "./errors.js";

export function checkClip(clip: unknown, what: string): "circle" | undefined {
  if (clip !== undefined && clip !== "circle")
    throw new TableSpecError(`${what} must be "circle" (or left out), got ${JSON.stringify(clip)}`);
  return clip;
}
/** What makes a `height` px tall photo a circle: the photo fills it from the top, its sides cut. */
export const roundCss = (height: number): Record<string, string> => ({
  width: `${height}px`,
  "border-radius": "50%",
  "object-fit": "cover",
  "object-position": "top",
});
