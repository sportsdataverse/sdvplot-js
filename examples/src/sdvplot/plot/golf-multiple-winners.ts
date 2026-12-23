import * as Plot from "@observablehq/plot";
import { GOLF_WINNERS_2026 } from "@sportsdataverse/examples/data";
import { headshots } from "@sportsdataverse/sdvplot/plot";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "PGA Tour golfers with more than one win: bars with a photo at each end",
  tags: ["plot", "headshots", "golf"],
} satisfies ExampleMeta;

const totals = new Map<string, { id: string; player: string; wins: number }>();
for (const w of GOLF_WINNERS_2026) {
  const row = totals.get(w.player_id) ?? { id: w.player_id, player: w.player, wins: 0 };
  row.wins += 1;
  totals.set(w.player_id, row);
}
const golfers = [...totals.values()].filter((g) => g.wins > 1);
export default Plot.plot({
  width: 640,
  height: 420,
  marginLeft: 130,
  x: { label: "Wins in 2026 →", ticks: [0, 1, 2, 3], tickFormat: "d", grid: true, domain: [0, 3.4] },
  y: { type: "band", label: null, tickSize: 0 },
  caption: "Without team events, the qualifying school and the Hero World Challenge. Data: ESPN",
  marks: [
    Plot.barX(golfers, { x: "wins", y: "player", fill: "#2a6f4e", sort: { y: "-x" } }),
    headshots(golfers, {
      league: "golf",
      x: (g: { wins: number }) => g.wins + 0.2,
      y: "player",
      player: "id",
      height: 0.1,
    }),
  ],
});
