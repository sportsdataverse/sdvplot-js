import * as Plot from "@observablehq/plot";
import { VOLLEYBALL_BEST_RECORDS_2026 } from "@sportsdataverse/examples/data";
import { loadLeague } from "@sportsdataverse/sdvplot";
import { logos } from "@sportsdataverse/sdvplot/plot";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "College volleyball's best records: wins at home, away and at neutral sites",
  tags: ["plot", "logos", "volleyball", "ncaa_wvolleyball"],
} satisfies ExampleMeta;

await loadLeague("ncaa_wvolleyball");
const teams = VOLLEYBALL_BEST_RECORDS_2026.map((t) => ({ ...t, label: `${t.team} (${t.wins}-${t.losses})` }));
const wins = teams.flatMap((t) => [
  { label: t.label, place: "Home", wins: t.home },
  { label: t.label, place: "Away", wins: t.away },
  { label: t.label, place: "Neutral site", wins: t.neutral },
]);
const order = ["Home", "Away", "Neutral site"];
export default Plot.plot({
  width: 720,
  height: 460,
  marginLeft: 230,
  x: { label: "Wins →", grid: true, domain: [0, 34] },
  y: { label: null, domain: teams.map((t) => t.label), tickSize: 0 },
  color: { domain: order, range: ["#1f4e79", "#5b9bd5", "#c5d9ee"], legend: true },
  caption: "Division I women, going into the 2026 NCAA tournament. Data: ESPN",
  marks: [
    Plot.barX(wins, { x: "wins", y: "label", fill: "place", order }),
    Plot.ruleX([0]),
    logos(teams, {
      league: "ncaa_wvolleyball",
      idSystem: "team_id",
      x: (t: { wins: number }) => t.wins + 1.3,
      y: "label",
      team: "team_id",
      height: 0.07,
    }),
  ],
});
