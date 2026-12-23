import { CHL_TEAMS_2026 } from "@sportsdataverse/examples/data";
import { defineTable } from "@sportsdataverse/sdvtables";
import { renderHTMLAsync } from "@sportsdataverse/sdvtables/html";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "OHL standings: junior hockey's 2025-26 top ten with logos and a shaded goal differential",
  tags: ["table", "recipe", "logo", "colorPills", "hockey", "ohl"],
} satisfies ExampleMeta;

const rows = CHL_TEAMS_2026.filter((t) => t.league === "ohl")
  .slice(0, 10)
  .map((t) => ({
    ...t,
    losses: t.games - t.wins,
    win_share: t.wins / t.games,
    diff: t.goals_for - t.goals_against,
  }));
const spec = defineTable<(typeof rows)[number]>()
  .columns((c) => [
    c.logo("team_id", { league: "ohl", idSystem: "team_id", label: "" }),
    c.text("team", { label: "Team" }),
    c.int("wins", { label: "W" }),
    c.int("losses", { label: "L" }),
    c.num("win_share", { label: "Win share", digits: 3 }),
    c.int("goals_for", { label: "GF" }),
    c.int("goals_against", { label: "GA" }),
    c.colorPills("diff", { label: "+/-", digits: 0, domain: [-120, 120] }),
  ])
  .titleHeader("The OHL's top ten", {
    kicker: "2025-26",
    subtitle: "Overtime and shootout losses counted as losses",
  })
  .sourceNote("Source: HockeyTech via fastRhockey")
  .theme("athletic")
  .build();
export default await renderHTMLAsync(spec, rows);
