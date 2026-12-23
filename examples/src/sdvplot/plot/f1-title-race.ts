import * as Plot from "@observablehq/plot";
import { F1_CONSTRUCTORS_2026 } from "@sportsdataverse/examples/data";
import { loadLeague } from "@sportsdataverse/sdvplot";
import { logos, teamColor } from "@sportsdataverse/sdvplot/plot";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "Formula 1 constructors: the 2026 title race, with each logo where its line ends",
  tags: ["plot", "logos", "teamColor", "f1"],
} satisfies ExampleMeta;

await loadLeague("f1");
type Total = (typeof F1_CONSTRUCTORS_2026)[number];
const rounds = Math.max(...F1_CONSTRUCTORS_2026.map((r) => r.round));
// From the last team up, keep each logo clear of the one below it.
let below = Number.NEGATIVE_INFINITY;
const ends = F1_CONSTRUCTORS_2026.filter((r) => r.round === rounds)
  .sort((a, b) => a.total - b.total)
  .map((r) => {
    below = Math.max(r.total, below + 36);
    return { ...r, spot: below };
  });
export default Plot.plot({
  width: 720,
  height: 500,
  x: { label: "Round →", domain: [1, rounds + 4], ticks: [1, 5, 9, 13, 17, 21] },
  y: { label: "↑ Points in Grands Prix", grid: true },
  color: teamColor("f1", { idSystem: "team_id", values: ends.map((r) => r.team_id) }),
  caption: "2026, sprints not included. Data: Jolpica",
  marks: [
    Plot.lineY(F1_CONSTRUCTORS_2026, { x: "round", y: "total", stroke: "team_id", strokeWidth: 2 }),
    Plot.link(ends, {
      x1: rounds,
      x2: rounds + 0.9,
      y1: "total",
      y2: "spot",
      stroke: "team_id",
      strokeOpacity: 0.5,
    }),
    logos(ends, {
      league: "f1",
      idSystem: "team_id",
      x: () => rounds + 1.7,
      y: "spot",
      team: "team_id",
      height: 0.055,
    }),
    Plot.text(ends, { x: rounds + 2.6, y: "spot", text: "total", textAnchor: "start" }),
    Plot.tip(
      F1_CONSTRUCTORS_2026,
      Plot.pointer({ x: "round", y: "total", title: (r: Total) => `${r.team_id}: ${r.total}` }),
    ),
  ],
});
