import * as Plot from "@observablehq/plot";
import { EUROLEAGUE_FIRST_HALF_2017_2026 } from "@sportsdataverse/examples/data";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "Is a good start real? EuroLeague first halves, their point margins and what came next",
  tags: ["plot", "recipe", "euroleague"],
} satisfies ExampleMeta;

const steps = ["Games won, first half", "What the margin said", "Games won, second half"];
const points = EUROLEAGUE_FIRST_HALF_2017_2026.flatMap((r) =>
  [r.first_half, r.margin_said, r.second_half].map((won, i) => ({
    record: r.record,
    clubs: r.clubs,
    step: steps[i],
    won,
  })),
);
const color = {
  domain: ["a win or more too good", "about right", "a win or more too poor"],
  range: ["#d1495b", "#8d99ae", "#1d3557"],
};
export default Plot.plot({
  width: 720,
  height: 380,
  marginLeft: 50,
  marginRight: 190,
  x: { type: "point", domain: steps, label: null },
  y: { label: "↑ Games won (%)", domain: [35, 62], ticks: 6, grid: true },
  color,
  caption: "155 club-seasons, 2016-17 to 2025-26 without 2019-20. Data: EuroLeague",
  marks: [
    Plot.line(points, { x: "step", y: "won", stroke: "record", strokeWidth: 2.5 }),
    Plot.dot(points, { x: "step", y: "won", fill: "record", r: 5 }),
    Plot.text(points, {
      x: "step",
      y: "won",
      text: (d: { won: number }) => d.won.toFixed(0),
      dy: -14,
      filter: (d: { record: string; step?: string }) => d.step === steps[0],
      fontWeight: "bold",
    }),
    Plot.text(points.slice(0, 9), {
      x: "step",
      y: (d: { record: string }) =>
        ({ "about right": 53.5, "a win or more too good": 49.6, "a win or more too poor": 46.2 })[d.record],
      text: (d: { record: string; clubs: number }) => `${d.record} (${d.clubs} clubs)`,
      fill: "record",
      textAnchor: "start",
      dx: 12,
      filter: (d: { step?: string }) => d.step === steps[2],
    }),
  ],
});
