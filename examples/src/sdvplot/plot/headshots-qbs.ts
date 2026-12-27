import * as Plot from "@observablehq/plot";
import { STANDINGS } from "@sportsdataverse/examples/data";
import { loadLeague, teamColorsSync } from "@sportsdataverse/sdvplot";
import { headshots } from "@sportsdataverse/sdvplot/plot";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "Round quarterback headshots, ringed in their team's colour, by team scoring",
  tags: ["plot", "headshots", "nfl"],
} satisfies ExampleMeta;

// ESPN player ids need no league data: headshots builds each URL from the id alone. The league is for the rings.
await loadLeague("nfl");
const color = (id: string): string => {
  const team = STANDINGS.find((s) => s.qb_espn_id === id)?.team;
  return (team && teamColorsSync("nfl", team)) || "grey";
};
export default Plot.plot({
  grid: true,
  x: { label: "Points for" },
  y: { label: "Points against", reverse: true },
  marks: [
    headshots(STANDINGS, {
      league: "nfl",
      x: "pf",
      y: "pa",
      player: "qb_espn_id",
      title: "qb",
      height: 0.14,
      clip: "circle",
      ring: color,
      placeholder: color,
    }),
  ],
});
