import * as Plot from "@observablehq/plot";
import { CHL_TEAMS_2026 } from "@sportsdataverse/examples/data";
import { loadLeague } from "@sportsdataverse/sdvplot";
import { logos } from "@sportsdataverse/sdvplot/plot";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "The WHL's back-to-back nights: the share of each team's games that came the night after another",
  tags: ["plot", "logos", "hockey", "whl"],
} satisfies ExampleMeta;

await loadLeague("whl");
const share = (t: Team) => (100 * t.second_nights) / t.games;
type Team = (typeof CHL_TEAMS_2026)[number];
const whl = CHL_TEAMS_2026.filter((t) => t.league === "whl").sort((a, b) => share(b) - share(a));
export default Plot.plot({
  width: 680,
  height: 620,
  marginLeft: 160,
  x: { label: "Games the night after another (%) →", grid: true, insetRight: 24 },
  y: { label: null, domain: whl.map((t) => t.team), tickSize: 0 },
  caption: "2025-26 regular season. Data: HockeyTech",
  marks: [
    Plot.barX(whl, { x: share, y: "team", fill: "#4a7ba6" }),
    Plot.ruleX([0]),
    logos(whl, {
      league: "whl",
      idSystem: "team_id",
      x: (t: Team) => share(t) + 1.5,
      y: "team",
      team: "team_id",
      height: 0.044,
    }),
  ],
});
