import * as Plot from "@observablehq/plot";
import { F1_DRIVERS_2026 } from "@sportsdataverse/examples/data";
import { loadLeague } from "@sportsdataverse/sdvplot";
import { logos, teamColor } from "@sportsdataverse/sdvplot/plot";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "Formula 1: who gains places on Sunday, by driver, with team logos and colors",
  tags: ["plot", "logos", "teamColor", "f1"],
} satisfies ExampleMeta;

await loadLeague("f1");
const drivers = F1_DRIVERS_2026.filter((d) => d.finished >= 10).sort(
  (a, b) => b.places_gained - a.places_gained,
);
type Driver = (typeof drivers)[number];
const label = (d: Driver) => `${d.driver} (${d.average_start.toFixed(0)})`;
export default Plot.plot({
  width: 720,
  height: 560,
  marginLeft: 160,
  x: { label: "Average places gained from the grid, in races finished →", grid: true, inset: 24 },
  y: { label: null, domain: drivers.map(label), tickSize: 0 },
  color: teamColor("f1", { idSystem: "team_id", values: [...new Set(drivers.map((d) => d.team_id))] }),
  caption: "2026. In brackets: average start. Data: Jolpica",
  marks: [
    Plot.barX(drivers, { x: "places_gained", y: label, fill: "team_id" }),
    Plot.ruleX([0]),
    logos(drivers, {
      league: "f1",
      idSystem: "team_id",
      x: (d: Driver) => d.places_gained + (d.places_gained < 0 ? -0.3 : 0.3),
      y: label,
      team: "team_id",
      height: 0.04,
    }),
  ],
});
