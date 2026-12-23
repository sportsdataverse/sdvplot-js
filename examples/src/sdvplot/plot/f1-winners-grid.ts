import * as Plot from "@observablehq/plot";
import { F1_GRID_WINS_2014_2025, F1_WINNERS_2026 } from "@sportsdataverse/examples/data";
import { loadLeague } from "@sportsdataverse/sdvplot";
import { logos } from "@sportsdataverse/sdvplot/plot";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "Formula 1: how often each place on the grid wins, with the 2026 winners' logos stacked on top",
  tags: ["plot", "recipe", "logos", "f1"],
} satisfies ExampleMeta;

await loadLeague("f1");
type Place = (typeof F1_GRID_WINS_2014_2025)[number];
const won = (p: Place) => (100 * p.wins) / p.starts;
const past = new Map(F1_GRID_WINS_2014_2025.map((p) => [p.grid, won(p)]));
// Stack each winner's logo over the place it started from.
const stacked = new Map<number, number>();
const winners = [...F1_WINNERS_2026]
  .sort((a, b) => a.team_id.localeCompare(b.team_id))
  .map((w) => {
    const below = stacked.get(w.grid) ?? 0;
    stacked.set(w.grid, below + 1);
    return { ...w, at: (past.get(w.grid) ?? 0) + 5 + 6 * below };
  });
export default Plot.plot({
  width: 760,
  height: 520,
  marginBottom: 50,
  x: {
    label: "Place on the grid, and how often it won",
    tickSize: 0,
    tickFormat: (grid: number) => `${grid}\n${(past.get(grid) ?? 0).toFixed(0)}%`,
  },
  y: { axis: null, domain: [0, 146] },
  caption: "Bars: 2014 to 2025. Logos: the 23 winners of 2026. Data: Jolpica",
  marks: [
    Plot.barY(F1_GRID_WINS_2014_2025, { x: "grid", y: won, fill: "#ccc" }),
    logos(winners, { league: "f1", idSystem: "team_id", x: "grid", y: "at", team: "team_id", height: 0.042 }),
  ],
});
