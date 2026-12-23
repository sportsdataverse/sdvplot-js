import * as Plot from "@observablehq/plot";
import { type League, teams } from "@sportsdataverse/sdvplot";
import { logos } from "@sportsdataverse/sdvplot/plot";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "Fifteen junior hockey leagues, up to ten team logos from each",
  tags: ["plot", "logos", "teams", "hockey", "ohl", "whl", "qmjhl"],
} satisfies ExampleMeta;

const leagues = [
  ["ohl", "Ontario (OHL)"],
  ["whl", "Western (WHL)"],
  ["qmjhl", "Quebec Maritimes (QMJHL)"],
  ["ushl", "United States (USHL)"],
  ["bchl", "British Columbia (BCHL)"],
  ["ajhl", "Alberta (AJHL)"],
  ["sjhl", "Saskatchewan (SJHL)"],
  ["mjhl", "Manitoba (MJHL)"],
  ["ojhl", "Ontario Junior A (OJHL)"],
  ["cchl", "Central Canada (CCHL)"],
  ["nojhl", "Northern Ontario (NOJHL)"],
  ["mhl", "Maritime (MHL)"],
  ["gojhl", "Greater Ontario (GOJHL)"],
  ["vijhl", "Vancouver Island (VIJHL)"],
  ["kijhl", "Kootenay (KIJHL)"],
] as const satisfies readonly (readonly [League, string])[];
const rows = await Promise.all(
  leagues.map(async ([league, label]) => {
    // teams() loads the league, so logos() can draw it.
    const all = [...(await teams(league))].sort((a, b) => (a.name ?? "").localeCompare(b.name ?? ""));
    return { league, label, teams: all.slice(0, 10).map((t, i) => ({ team_id: t.team_id, place: i + 1 })) };
  }),
);
export default Plot.plot({
  width: 760,
  height: 860,
  marginLeft: 190,
  x: { axis: null, domain: [0.5, 10.5] },
  y: { label: null, domain: leagues.map(([, label]) => label), tickSize: 0 },
  // One layer per league: a mark takes one `league`.
  marks: rows.map((r) =>
    logos(r.teams, {
      league: r.league,
      idSystem: "team_id",
      x: "place",
      y: () => r.label,
      team: "team_id",
      height: 0.052,
    }),
  ),
});
