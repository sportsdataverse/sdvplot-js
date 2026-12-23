import * as Plot from "@observablehq/plot";
import { CFL_STANDINGS_2021_2022 } from "@sportsdataverse/examples/data";
import { loadLeague } from "@sportsdataverse/sdvplot";
import { logos, teamColor } from "@sportsdataverse/sdvplot/plot";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "The CFL from 2021 (faded) to 2022: points scored and allowed a game, one line per team",
  tags: ["plot", "logos", "teamColor", "cfl"],
} satisfies ExampleMeta;

await loadLeague("cfl");
const rates = CFL_STANDINGS_2021_2022.map((t) => {
  const games = t.wins + t.losses + t.ties;
  return { ...t, scored: t.points_for / games, allowed: t.points_against / games };
});
const at = { league: "cfl", idSystem: "team_id", x: "scored", y: "allowed", team: "team_id" } as const;
export default Plot.plot({
  width: 640,
  height: 600,
  grid: true,
  inset: 24,
  x: { label: "Points scored a game →" },
  y: { label: "↑ Points allowed a game (fewer is higher)", reverse: true },
  color: teamColor("cfl", { idSystem: "team_id", values: [...new Set(rates.map((t) => t.team_id))] }),
  caption: "Dashed: scored as many as allowed. Data: ESPN",
  marks: [
    Plot.link([0], { x1: 17, y1: 17, x2: 28, y2: 28, stroke: "#888", strokeDasharray: "5,5" }),
    Plot.line(rates, { x: "scored", y: "allowed", stroke: "team_id", strokeWidth: 2, strokeOpacity: 0.6 }),
    logos(
      rates.filter((t) => t.season === 2021),
      { ...at, height: 0.055, alpha: 0.35 },
    ),
    logos(
      rates.filter((t) => t.season === 2022),
      { ...at, height: 0.085 },
    ),
  ],
});
