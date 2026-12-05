import * as Plot from "@observablehq/plot";
import { SDVJS_NBA_STANDINGS_2025 } from "@sportsdataverse/examples/data";
import { loadLeague } from "@sportsdataverse/sdvplot";
import { logos, teamColor } from "@sportsdataverse/sdvplot/plot";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "sportsdataverse-js standings: logos at points scored against points allowed, in team colours",
  tags: ["plot", "logos", "teamColor", "sportsdataverse-js", "nba"],
} satisfies ExampleMeta;

await loadLeague("nba");
// `team_id` is what sportsdataverse-js returns: ESPN's id as a decimal string ("5"). idSystem "espn" reads it as one, so
// a number that is another provider's id for another team can never be taken for it.
export default Plot.plot({
  grid: true,
  height: 460,
  x: { label: "Points scored per game", domain: [103, 124] },
  y: { label: "Points allowed per game", reverse: true, domain: [104, 122] },
  color: teamColor("nba", { values: SDVJS_NBA_STANDINGS_2025.map((s) => s.abbreviation) }),
  caption: "2024-25 NBA regular season, final. Data: ESPN standings through sportsdataverse-js",
  marks: [
    Plot.dot(SDVJS_NBA_STANDINGS_2025, {
      x: "avg_points_for",
      y: "avg_points_against",
      fill: "abbreviation",
      r: 15,
      fillOpacity: 0.25,
    }),
    logos(SDVJS_NBA_STANDINGS_2025, {
      league: "nba",
      x: "avg_points_for",
      y: "avg_points_against",
      team: "team_id",
      idSystem: "espn",
      height: 0.06,
    }),
  ],
});
