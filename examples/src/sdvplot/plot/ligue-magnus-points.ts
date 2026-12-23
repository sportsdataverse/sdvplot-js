import * as Plot from "@observablehq/plot";
import { MAGNUS_STANDINGS_2026 } from "@sportsdataverse/examples/data";
import { loadLeague } from "@sportsdataverse/sdvplot";
import { logos, teamColor } from "@sportsdataverse/sdvplot/plot";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "Ligue Magnus points: bars in team colours, a logo at each end",
  tags: ["plot", "logos", "teamColor", "magnus"],
} satisfies ExampleMeta;

await loadLeague("magnus");
const teams = MAGNUS_STANDINGS_2026.map((t) => ({ id: String(t.team_id), team: t.team, points: t.points }));
const name = new Map(teams.map((t) => [t.id, t.team]));
export default Plot.plot({
  width: 640,
  height: 440,
  marginLeft: 130,
  x: { label: "Points →", grid: true, insetRight: 40 },
  y: { type: "band", label: null, tickFormat: (id: string) => name.get(id) ?? id, tickSize: 0 },
  color: teamColor("magnus", { idSystem: "team_id", values: teams.map((t) => t.id) }),
  caption: "2025-26 regular season. Data: FFHG via fastRhockey",
  marks: [
    Plot.barX(teams, { x: "points", y: "id", fill: "id", sort: { y: "-x" } }),
    logos(teams, {
      league: "magnus",
      idSystem: "team_id",
      x: (t: { points: number }) => t.points + 5,
      y: "id",
      team: "id",
      height: 0.07,
    }),
  ],
});
