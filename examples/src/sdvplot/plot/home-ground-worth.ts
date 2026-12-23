import * as Plot from "@observablehq/plot";
import { HOME_GROUND_WORTH_2015_2026 } from "@sportsdataverse/examples/data";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "What is home ground worth? AFL and NRL, by where the visitors came from",
  tags: ["plot", "recipe", "afl", "nrl"],
} satisfies ExampleMeta;

type Row = (typeof HOME_GROUND_WORTH_2015_2026)[number];
const names: Record<string, string> = {
  "ground is shared": "The ground is\ntheirs too",
  "visitors are local": "They're from the\nsame city or state",
  "visitors traveled": "They traveled",
};
const y = (r: Row) => names[r.kind];
export default Plot.plot({
  width: 760,
  height: 300,
  marginLeft: 130,
  marginTop: 40,
  fx: { label: null },
  x: { label: "Points home ground was worth →", grid: true, domain: [-7, 13] },
  y: { label: "The visitors", domain: Object.values(names), tickSize: 0 },
  caption: "AFL 2017 to 2026, NRL 2015 to 2026, without 2020 and 2021. Lines: ±2 standard errors. Data: ESPN",
  marks: [
    Plot.ruleX([0], { stroke: "#888" }),
    Plot.ruleY(HOME_GROUND_WORTH_2015_2026, {
      fx: "league",
      x1: (r: Row) => r.points - r.give_or_take,
      x2: (r: Row) => r.points + r.give_or_take,
      y,
      stroke: "#1f4e79",
      strokeWidth: 3,
    }),
    Plot.dot(HOME_GROUND_WORTH_2015_2026, { fx: "league", x: "points", y, r: 6, fill: "#1f4e79" }),
    Plot.text(HOME_GROUND_WORTH_2015_2026, {
      fx: "league",
      x: "points",
      y,
      dy: -14,
      stroke: "white",
      strokeWidth: 5,
      fill: "black",
      text: (r: Row) => `${r.points.toFixed(1)} (${r.games.toLocaleString("en-US")} games)`,
    }),
  ],
});
