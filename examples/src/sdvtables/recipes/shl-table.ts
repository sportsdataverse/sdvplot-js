import { shlGames2026 } from "@sportsdataverse/examples/data";
import { defineTable } from "@sportsdataverse/sdvtables";
import { renderHTMLAsync } from "@sportsdataverse/sdvtables/html";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "SHL table: 14 teams from 364 games, with the playoff and play-in lines",
  tags: ["table", "recipe", "cutline", "logo", "tally", "shl"],
} satisfies ExampleMeta;

// The table built from the games: 3 points for a regulation win, 2 for one in overtime or a shootout, 1 for losing there.
const games = await shlGames2026();
const names = new Map(games.map((g) => [g.home, g.home_name]));
const table = new Map<
  string,
  { team: string; w: number; otw: number; otl: number; l: number; gf: number; ga: number }
>();
for (const g of games)
  for (const home of [true, false]) {
    const team = home ? g.home : g.away;
    const [gf, ga] = home ? [g.home_score, g.away_score] : [g.away_score, g.home_score];
    const row = table.get(team) ?? { team, w: 0, otw: 0, otl: 0, l: 0, gf: 0, ga: 0 };
    const extra = g.overtime || g.shootout;
    row[gf > ga ? (extra ? "otw" : "w") : extra ? "otl" : "l"] += 1;
    row.gf += gf;
    row.ga += ga;
    table.set(team, row);
  }
const rows = [...table.values()]
  .map((r) => ({
    ...r,
    name: names.get(r.team) ?? r.team,
    diff: r.gf - r.ga,
    points: 3 * r.w + 2 * r.otw + r.otl,
  }))
  .sort((a, b) => b.points - a.points || b.diff - a.diff)
  .map((r, i) => ({ place: i + 1, ...r }));
const spec = defineTable<(typeof rows)[number]>()
  .columns((c) => [
    c.rank("place", { label: "" }),
    c.logo("team", { league: "shl", label: "" }),
    c.text("name", { label: "Team" }),
    c.tally(["w", "otw", "otl", "l"], { label: "W-OTW-OTL-L" }),
    c.int("gf", { label: "GF" }),
    c.int("ga", { label: "GA" }),
    c.int("diff", { label: "+/-" }),
    c.int("points", { label: "Pts" }),
  ])
  .cutline([6, 10], { label: ["Quarterfinals above", "Play-in above"] })
  .titleHeader("SHL", { kicker: "Sweden 2025-26", subtitle: "Final regular-season table" })
  .sourceNote("Source: shl.se via fastRhockey")
  .theme("athletic")
  .build();
export default await renderHTMLAsync(spec, rows);
