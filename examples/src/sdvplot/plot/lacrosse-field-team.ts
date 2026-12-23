import * as Plot from "@observablehq/plot";
import { loadLeague } from "@sportsdataverse/sdvplot";
import { surface } from "@sportsdataverse/sdvplot/plot";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "Lacrosse fields with a team's logo at midfield: the PLL and the college men's game",
  tags: ["plot", "surface", "centerLogo", "lacrosse", "pll", "ncaa_mlacrosse"],
} satisfies ExampleMeta;

await Promise.all([loadLeague("pll"), loadLeague("ncaa_mlacrosse")]);
// The grass stays green, as it does for soccer and baseball.
const draw = (key: string, team: string) => {
  const field = surface(key, { team, centerLogo: true });
  return Plot.plot({ ...field.scales, width: 560, caption: `${key}: ${team}`, marks: field.marks });
};
const div = document.createElement("div");
div.style.cssText = "display:flex;flex-wrap:wrap;gap:16px;align-items:end";
div.append(draw("pll", "New York Atlas"), draw("ncaa_mlacrosse", "Notre Dame"));
export default div;
