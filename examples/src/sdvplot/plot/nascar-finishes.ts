import * as Plot from "@observablehq/plot";
import { NASCAR_CUP_TOP_TEN_2026 } from "@sportsdataverse/examples/data";
import { headshots } from "@sportsdataverse/sdvplot/plot";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "NASCAR Cup Series top ten: wins, top-fives and top-tens, a driver on each bar",
  tags: ["plot", "headshots", "nascar", "racing"],
} satisfies ExampleMeta;

const drivers = NASCAR_CUP_TOP_TEN_2026.map((d) => ({ ...d, name: d.driver.split(" ").at(-1) ?? d.driver }));
// A win is also a top-five and a top-five is also a top-ten: subtract, so the bars stack.
const finishes = drivers.flatMap((d) => [
  { name: d.name, finish: "Wins", races: d.wins },
  { name: d.name, finish: "Other top-fives", races: d.top5 - d.wins },
  { name: d.name, finish: "Other top-tens", races: d.top10 - d.top5 },
]);
const order = ["Wins", "Other top-fives", "Other top-tens"];
export default Plot.plot({
  width: 720,
  height: 440,
  x: { label: null, domain: drivers.map((d) => d.name), tickSize: 0 },
  y: { label: "↑ Races", grid: true, domain: [0, 28] },
  color: { domain: order, range: ["#8a1c1c", "#d9705f", "#f0c9bf"], legend: true },
  caption: "2026, in order of the final standings. Data: ESPN",
  marks: [
    Plot.barY(finishes, { x: "name", y: "races", fill: "finish", order }),
    Plot.ruleY([0]),
    headshots(drivers, {
      league: "racing",
      x: "name",
      y: (d: { top10: number }) => d.top10 + 1.7,
      player: "driver_id",
      height: 0.12,
    }),
  ],
});
