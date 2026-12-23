import * as Plot from "@observablehq/plot";
import { F1_CIRCUITS_2014_2026 } from "@sportsdataverse/examples/data";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "Formula 1: a circuit's past says little about how closely its next race follows the grid",
  tags: ["plot", "recipe", "f1"],
} satisfies ExampleMeta;

type Circuit = (typeof F1_CIRCUITS_2014_2026)[number];
// Names that would run into a neighbor go to the left of their dot, or below it.
const left = new Set(["Monza", "Barcelona", "Montreal"]);
const below = new Set(["Monaco"]);
const name = { x: "before", y: "after", text: "circuit" } as const;
export default Plot.plot({
  width: 640,
  height: 540,
  x: { label: "How closely races followed the grid, 2014 to 2022 →", domain: [0.42, 0.78] },
  y: { label: "↑ The same circuits, 2023 to 2026", domain: [0.4, 0.9] },
  grid: true,
  caption: "1 is a race that finishes in grid order. Circuits with 3+ races on both sides. Data: Jolpica",
  marks: [
    Plot.link([0], { x1: 0.42, y1: 0.42, x2: 0.78, y2: 0.78, stroke: "#888", strokeDasharray: "5,5" }),
    Plot.dot(F1_CIRCUITS_2014_2026, {
      x: "before",
      y: "after",
      r: 5,
      fill: (c: Circuit) => (c.circuit === "Monaco" ? "#e10600" : "#444"),
    }),
    Plot.text(F1_CIRCUITS_2014_2026, {
      ...name,
      filter: (c: Circuit) => !left.has(c.circuit) && !below.has(c.circuit),
      textAnchor: "start",
      dx: 9,
      dy: -2,
    }),
    Plot.text(F1_CIRCUITS_2014_2026, {
      ...name,
      filter: (c: Circuit) => left.has(c.circuit),
      textAnchor: "end",
      dx: -9,
      dy: -2,
    }),
    Plot.text(F1_CIRCUITS_2014_2026, {
      ...name,
      filter: (c: Circuit) => below.has(c.circuit),
      dy: 14,
    }),
  ],
});
