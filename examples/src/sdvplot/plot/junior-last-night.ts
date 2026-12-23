import * as Plot from "@observablehq/plot";
import { JUNIOR_LAST_NIGHT_2022_2026 } from "@sportsdataverse/examples/data";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "Who played last night? How often junior hockey's home teams won, by who was on a second night",
  tags: ["plot", "recipe", "hockey"],
} satisfies ExampleMeta;

type Row = (typeof JUNIOR_LAST_NIGHT_2022_2026)[number];
const colors: Record<string, string> = { "Only the visitors": "#2a7f62", "Only the home team": "#c8553d" };
const color = (r: Row) => colors[r.who] ?? "#6b7280";
const range = (r: Row) => 1.96 * Math.sqrt((r.home_win_pct * (100 - r.home_win_pct)) / r.games);
export default Plot.plot({
  width: 720,
  height: 320,
  marginLeft: 130,
  marginTop: 36,
  x: { label: "Home team won (%) →", grid: true, domain: [47, 60] },
  y: { label: null, domain: JUNIOR_LAST_NIGHT_2022_2026.map((r) => r.who), tickSize: 0 },
  caption: "15 junior leagues, 2021-22 to 2025-26. Lines: 95% ranges. Data: HockeyTech",
  marks: [
    Plot.ruleX([50], { stroke: "#888", strokeDasharray: "5,5" }),
    Plot.ruleY(JUNIOR_LAST_NIGHT_2022_2026, {
      x1: (r: Row) => r.home_win_pct - range(r),
      x2: (r: Row) => r.home_win_pct + range(r),
      y: "who",
      stroke: color,
      strokeWidth: 3,
      strokeOpacity: 0.5,
    }),
    Plot.dot(JUNIOR_LAST_NIGHT_2022_2026, { x: "home_win_pct", y: "who", r: 6, fill: color }),
    Plot.text(JUNIOR_LAST_NIGHT_2022_2026, {
      x: "home_win_pct",
      y: "who",
      dy: -16,
      text: (r: Row) => `${r.home_win_pct.toFixed(1)}% of ${r.games.toLocaleString("en-US")}`,
    }),
  ],
});
