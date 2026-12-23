import { NLL_STANDINGS_2026 } from "@sportsdataverse/examples/data";
import { defineTable } from "@sportsdataverse/sdvtables";
import { renderHTMLAsync } from "@sportsdataverse/sdvtables/html";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "NLL standings: 14 box lacrosse teams with logos and a shaded goal differential",
  tags: ["table", "recipe", "logo", "colorPills", "lacrosse", "nll"],
} satisfies ExampleMeta;

const rows = NLL_STANDINGS_2026.map((r) => ({
  ...r,
  win_pct: r.wins / (r.wins + r.losses),
  diff: r.goals_for - r.goals_against,
}));
const spec = defineTable<(typeof rows)[number]>()
  .columns((c) => [
    c.logo("team_id", { league: "nll", idSystem: "team_id", label: "" }),
    c.text("team", { label: "Team" }),
    c.int("wins", { label: "W" }),
    c.int("losses", { label: "L" }),
    c.num("win_pct", { label: "Win %", digits: 3 }),
    c.int("goals_for", { label: "GF" }),
    c.int("goals_against", { label: "GA" }),
    c.colorPills("diff", { label: "+/-", digits: 0, domain: [-50, 50] }),
  ])
  .titleHeader("National Lacrosse League", { kicker: "2025-26", subtitle: "Final regular-season standings" })
  .sourceNote("Source: ESPN")
  .theme("athletic")
  .build();
export default await renderHTMLAsync(spec, rows);
