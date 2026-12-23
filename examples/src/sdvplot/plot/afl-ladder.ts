import * as Plot from "@observablehq/plot";
import { AFL_LADDER_2026 } from "@sportsdataverse/examples/data";
import { loadLeague } from "@sportsdataverse/sdvplot";
import { logos, teamColor } from "@sportsdataverse/sdvplot/plot";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "AFL ladder: percentage bars from 100 in club colors, a logo at each end",
  tags: ["plot", "logos", "teamColor", "afl"],
} satisfies ExampleMeta;

await loadLeague("afl");
type Club = (typeof AFL_LADDER_2026)[number];
export default Plot.plot({
  width: 720,
  height: 560,
  marginLeft: 160,
  x: { label: "Points scored for every 100 allowed →", grid: true, domain: [55, 145] },
  y: { label: null, domain: AFL_LADDER_2026.map((c) => c.team), tickSize: 0 },
  color: teamColor("afl", { idSystem: "team_id", values: AFL_LADDER_2026.map((c) => c.team_id) }),
  caption: "2026 home-and-away season, in ladder order. Data: ESPN",
  marks: [
    Plot.barX(AFL_LADDER_2026, { x1: 100, x2: "percentage", y: "team", fill: "team_id" }),
    Plot.ruleX([100]),
    logos(AFL_LADDER_2026, {
      league: "afl",
      idSystem: "team_id",
      x: (c: Club) => c.percentage + (c.percentage < 100 ? -3 : 3),
      y: "team",
      team: "team_id",
      height: 0.05,
    }),
  ],
});
