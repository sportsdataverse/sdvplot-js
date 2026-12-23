import * as Plot from "@observablehq/plot";
import { loadLeague } from "@sportsdataverse/sdvplot";
import { surface } from "@sportsdataverse/sdvplot/plot";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "A CFL field and an NFL field at one scale, each in a team's colors with its logo at midfield",
  tags: ["plot", "surface", "centerLogo", "cfl", "nfl"],
} satisfies ExampleMeta;

await Promise.all([loadLeague("cfl"), loadLeague("nfl")]);
const draw = (key: "cfl" | "nfl", team: string) => {
  const field = surface(key, { team, centerLogo: true });
  // Both are drawn in yards, so one number of pixels a yard shows the real difference in size.
  const [x0 = 0, x1 = 0] = field.scales.x.domain as number[];
  return Plot.plot({ ...field.scales, width: 4 * (x1 - x0), caption: key.toUpperCase(), marks: field.marks });
};
const div = document.createElement("div");
div.style.cssText = "display:flex;flex-wrap:wrap;gap:16px;align-items:end";
div.append(draw("cfl", "Winnipeg Blue Bombers"), draw("nfl", "GB"));
export default div;
