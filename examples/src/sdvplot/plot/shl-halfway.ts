import * as Plot from "@observablehq/plot";
import { SHL_HALFWAY_2019_2025, shlGames2026 } from "@sportsdataverse/examples/data";
import { loadLeague } from "@sportsdataverse/sdvplot";
import { logos } from "@sportsdataverse/sdvplot/plot";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "When is a top-six place safe? SHL places at halfway, and who held on",
  tags: ["plot", "logos", "recipe", "shl"],
} satisfies ExampleMeta;

await loadLeague("shl");
const games = [...(await shlGames2026())].sort((a, b) => a.date.localeCompare(b.date));
/** The teams in table order after each one's first `n` games: points, then goal difference. */
function table(n: number): string[] {
  const teams = [...new Set(games.map((g) => g.home))].map((team) => {
    let points = 0;
    let goals = 0;
    for (const g of games.filter((g) => g.home === team || g.away === team).slice(0, n)) {
      const margin = (g.home_score - g.away_score) * (g.home === team ? 1 : -1);
      const extra = g.overtime || g.shootout;
      points += margin > 0 ? (extra ? 2 : 3) : extra ? 1 : 0;
      goals += margin;
    }
    return { team, points, goals };
  });
  return teams.sort((a, b) => b.points - a.points || b.goals - a.goals).map((t) => t.team);
}
const topSix = table(52).slice(0, 6);
const rate = SHL_HALFWAY_2019_2025.map((r) => ({ place: r.place, held: r.top_six / r.teams }));
const halfway = table(26).map((team, i) => ({
  team,
  place: i + 1,
  at: (rate[i]?.held ?? 0) + 0.08,
  made: topSix.includes(team),
}));
const crests = (made: boolean, opacity: number) =>
  logos(
    halfway.filter((t) => t.made === made),
    { league: "shl", x: "place", y: "at", team: "team", height: 0.085, opacity },
  );
export default Plot.plot({
  width: 720,
  height: 400,
  x: { type: "band", label: "Place after 26 of 52 games →", domain: rate.map((r) => r.place) },
  y: { label: "↑ Finished in the top six (%)", percent: true, domain: [0, 115], ticks: [0, 25, 50, 75, 100] },
  caption:
    "Bars: 2018-19 to 2024-25, dark for the top six. Logos: 2025-26 teams at their halfway place, faded if they missed the top six. Data: shl.se",
  marks: [
    Plot.barY(rate, {
      x: "place",
      y: "held",
      fill: (r: { place: number }) => (r.place <= 6 ? "#1d3557" : "#b9c4d0"),
    }),
    Plot.ruleY([0]),
    crests(true, 1),
    crests(false, 0.3),
  ],
});
