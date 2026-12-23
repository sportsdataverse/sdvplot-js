import * as Plot from "@observablehq/plot";
import { ACB_STANDINGS_2026 } from "@sportsdataverse/examples/data";
import { loadLeague } from "@sportsdataverse/sdvplot";
import { logos, meanLines } from "@sportsdataverse/sdvplot/plot";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "Liga ACB: points scored against points allowed, as crests",
  tags: ["plot", "logos", "meanLines", "acb"],
} satisfies ExampleMeta;

await loadLeague("acb");
const clubs = ACB_STANDINGS_2026.map((c) => ({
  club: String(c.club_id),
  scored: c.points_for / (c.wins + c.losses),
  allowed: c.points_against / (c.wins + c.losses),
}));
export default Plot.plot({
  width: 640,
  height: 460,
  inset: 24,
  x: { label: "Points scored per game →" },
  // reversed: the best defences are at the top, so the best teams are top right
  y: { label: "↑ Points allowed per game (reversed)", reverse: true },
  caption: "2025-26 regular season; dashed lines are league averages. Data: ACB via hoopR",
  marks: [
    meanLines(clubs, { x: "scored", y: "allowed", stroke: "#888" }),
    logos(clubs, {
      league: "acb",
      idSystem: "team_id",
      x: "scored",
      y: "allowed",
      team: "club",
      height: 0.09,
    }),
  ],
});
