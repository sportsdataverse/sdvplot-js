import * as Plot from "@observablehq/plot";
import { SDVJS_NBA_STANDINGS_2025 } from "@sportsdataverse/examples/data";
import { loadLeague, teamColorsSync } from "@sportsdataverse/sdvplot";
import { logos } from "@sportsdataverse/sdvplot/plot";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "sportsdataverse-js standings: logos at points scored against points allowed, in team colours",
  tags: ["plot", "logos", "teamColorsSync", "sportsdataverse-js", "nba"],
} satisfies ExampleMeta;

await loadLeague("nba");
// `team_id` is what sportsdataverse-js returns: ESPN's id as a decimal string ("5"). idSystem "espn" reads it as one, so
// a number that is another provider's id for another team can never be taken for it: the logo and the colour both
// come from it.
const colors = teamColorsSync(
  "nba",
  SDVJS_NBA_STANDINGS_2025.map((s) => s.team_id),
  { idSystem: "espn" },
);
const rows = SDVJS_NBA_STANDINGS_2025.map((s, i) => ({ ...s, color: colors[i] ?? "#808080" }));
// the data's extent, a point of padding each side
const pad = (values: number[]): [number, number] => [
  Math.floor(Math.min(...values)) - 1,
  Math.ceil(Math.max(...values)) + 1,
];

export default Plot.plot({
  grid: true,
  height: 460,
  x: { label: "Points scored per game", domain: pad(rows.map((r) => r.avg_points_for)) },
  y: { label: "Points allowed per game", reverse: true, domain: pad(rows.map((r) => r.avg_points_against)) },
  caption: "2024-25 NBA regular season, final. Data: ESPN standings through sportsdataverse-js",
  marks: [
    Plot.dot(rows, {
      x: "avg_points_for",
      y: "avg_points_against",
      fill: { value: "color", scale: null },
      r: 15,
      fillOpacity: 0.25,
    }),
    logos(rows, {
      league: "nba",
      x: "avg_points_for",
      y: "avg_points_against",
      team: "team_id",
      idSystem: "espn",
      height: 0.06,
    }),
  ],
});
