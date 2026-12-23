import * as Plot from "@observablehq/plot";
import { AFL_HOME_GAMES_2026 } from "@sportsdataverse/examples/data";
import { loadLeague } from "@sportsdataverse/sdvplot";
import { logos, teamColor } from "@sportsdataverse/sdvplot/plot";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "AFL home games in 2026: against a visitor, or against a club that shares the ground",
  tags: ["plot", "logos", "teamColor", "recipe", "afl"],
} satisfies ExampleMeta;

await loadLeague("afl");
type Club = (typeof AFL_HOME_GAMES_2026)[number];
export default Plot.plot({
  width: 720,
  height: 560,
  marginLeft: 160,
  x: { label: "Home games on the club's own ground →", grid: true, domain: [0, 13] },
  y: { label: null, domain: AFL_HOME_GAMES_2026.map((c) => c.team), tickSize: 0 },
  color: teamColor("afl", { idSystem: "team_id", values: AFL_HOME_GAMES_2026.map((c) => c.team_id) }),
  caption: "In grey: the visitors call the ground home too. 2026 home-and-away season. Data: ESPN",
  marks: [
    Plot.barX(AFL_HOME_GAMES_2026, { x1: 0, x2: "own", y: "team", fill: "team_id" }),
    Plot.barX(AFL_HOME_GAMES_2026, {
      x1: "own",
      x2: (c: Club) => c.own + c.shared,
      y: "team",
      fill: "#bbb",
    }),
    Plot.ruleX([0]),
    logos(AFL_HOME_GAMES_2026, {
      league: "afl",
      idSystem: "team_id",
      x: (c: Club) => c.own + c.shared + 0.5,
      y: "team",
      team: "team_id",
      height: 0.05,
    }),
  ],
});
