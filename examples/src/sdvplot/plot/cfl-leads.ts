import * as Plot from "@observablehq/plot";
import { CFL_NFL_LEADS_2015_2025, NFL_LEAD_CURVE_2015_2025 } from "@sportsdataverse/examples/data";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "Is a CFL lead less safe than an NFL lead? CFL leads after three quarters against the NFL's odds",
  tags: ["plot", "recipe", "cfl", "nfl"],
} satisfies ExampleMeta;

const cfl = CFL_NFL_LEADS_2015_2025.filter((r) => r.league === "CFL").map((r) => {
  const share = r.held / r.games;
  // The 95% Wilson range, which behaves at 0% and 100%.
  const middle = (share + 1.92 / r.games) / (1 + 3.84 / r.games);
  const half =
    (1.96 * Math.sqrt((share * (1 - share)) / r.games + 0.96 / r.games ** 2)) / (1 + 3.84 / r.games);
  return { ...r, share, low: middle - half, high: middle + half };
});
type Size = (typeof cfl)[number];
export default Plot.plot({
  width: 720,
  height: 440,
  marginRight: 40,
  grid: true,
  x: { label: "Points ahead after three quarters →", domain: [0, 30] },
  y: { label: "↑ How often the lead held", domain: [0.3, 1.02], tickFormat: "%", ticks: 5 },
  caption: "Dots: CFL, 2021 and 2022, with 95% ranges. Line: NFL, 2015 to 2025. Data: ESPN",
  marks: [
    Plot.line(NFL_LEAD_CURVE_2015_2025, { x: "lead", y: "share", stroke: "#4a7ab5", strokeWidth: 3 }),
    Plot.ruleX(cfl, {
      x: "average_lead",
      y1: "low",
      y2: "high",
      stroke: "#c8102e",
      strokeWidth: 3,
      strokeOpacity: 0.5,
    }),
    Plot.dot(cfl, { x: "average_lead", y: "share", r: 6, fill: "#c8102e" }),
    Plot.text(cfl, {
      x: "average_lead",
      y: "share",
      dx: 10,
      dy: 18,
      textAnchor: "start",
      text: (r: Size) => `${r.size}\n${r.held} of ${r.games}`,
    }),
  ],
});
