import * as Plot from "@observablehq/plot";
import { shlGames2026 } from "@sportsdataverse/examples/data";
import { loadLeague } from "@sportsdataverse/sdvplot";
import { logos, teamColor } from "@sportsdataverse/sdvplot/plot";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "SHL points race: 14 cumulative lines, each ending in its team's logo",
  tags: ["plot", "logos", "teamColor", "shl"],
} satisfies ExampleMeta;

await loadLeague("shl");
// Three points for a win in regulation, two for one in overtime or a shootout, one for losing there.
const totals = new Map<string, { game: number; points: number }>();
const race = [...(await shlGames2026())]
  .sort((a, b) => a.date.localeCompare(b.date))
  .flatMap((g) =>
    ([g.home, g.away] as const).map((team) => {
      const won = team === g.home ? g.home_score > g.away_score : g.away_score > g.home_score;
      const extra = g.overtime || g.shootout;
      const before = totals.get(team) ?? { game: 0, points: 0 };
      const now = { game: before.game + 1, points: before.points + (won ? (extra ? 2 : 3) : extra ? 1 : 0) };
      totals.set(team, now);
      return { team, ...now };
    }),
  );
// Fourteen teams finish within 49 points, so the logos take turns in four columns to keep clear of each other.
const ends = race
  .filter((r) => r.game === 52)
  .sort((a, b) => b.points - a.points)
  .map((r, i) => ({ ...r, at: 55 + 4.5 * (i % 4) }));
export default Plot.plot({
  width: 720,
  height: 460,
  x: { label: "Game →", domain: [1, 71], ticks: [1, 13, 26, 39, 52] },
  y: { label: "↑ Points", grid: true, domain: [0, 114] },
  color: teamColor("shl", { values: ends.map((r) => r.team) }),
  caption: "2025-26 regular season. Data: shl.se via fastRhockey",
  marks: [
    Plot.lineY(race, { x: "game", y: "points", stroke: "team", tip: true }),
    logos(ends, { league: "shl", x: "at", y: "points", team: "team", height: 0.075 }),
  ],
});
