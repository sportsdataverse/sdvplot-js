import * as Plot from "@observablehq/plot";
import { EUROLEAGUE_STANDINGS_2026 } from "@sportsdataverse/examples/data";
import { loadLeague } from "@sportsdataverse/sdvplot";
import { logos, teamColor } from "@sportsdataverse/sdvplot/plot";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "EuroLeague point differential: bars in club colours, a crest at each end",
  tags: ["plot", "logos", "teamColor", "euroleague"],
} satisfies ExampleMeta;

await loadLeague("euroleague");
// The feed's own points_difference is text ("+262"), so subtract.
const clubs = EUROLEAGUE_STANDINGS_2026.map((c) => ({
  club: c.club_code,
  diff: c.points_for - c.points_against,
}));
export default Plot.plot({
  width: 760,
  height: 380,
  x: { axis: null },
  y: { label: "↑ Point differential", grid: true, insetTop: 24, insetBottom: 24 },
  color: teamColor("euroleague", { values: clubs.map((c) => c.club) }),
  caption: "2025-26 regular season. Data: EuroLeague via hoopR",
  marks: [
    Plot.barY(clubs, { x: "club", y: "diff", fill: "club", sort: { x: "-y" } }),
    Plot.ruleY([0]),
    logos(clubs, {
      league: "euroleague",
      x: "club",
      y: (c: { diff: number }) => c.diff + (c.diff < 0 ? -24 : 24),
      team: "club",
      height: 0.075,
    }),
  ],
});
