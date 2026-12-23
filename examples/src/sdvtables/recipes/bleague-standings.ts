import { BLEAGUE_STANDINGS_2026 } from "@sportsdataverse/examples/data";
import { defineTable } from "@sportsdataverse/sdvtables";
import { renderHTMLAsync } from "@sportsdataverse/sdvtables/html";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "B.League standings: two conferences, logos and a shaded point differential",
  tags: ["table", "recipe", "groupBy", "logo", "colorPills", "bleague"],
} satisfies ExampleMeta;

// The top eight of each conference. The league's feed names its clubs in Japanese, so the logo does the work abroad.
const rows = BLEAGUE_STANDINGS_2026.filter((r) => r.rank <= 8).map((r) => ({
  ...r,
  conference: `${r.conference} Conference`,
}));
const spec = defineTable<(typeof rows)[number]>()
  .columns((c) => [
    c.rank("rank", { label: "" }),
    c.logo("team_id", { league: "bleague", idSystem: "team_id", label: "" }),
    c.text("team", { label: "Club" }),
    c.int("wins", { label: "W" }),
    c.int("losses", { label: "L" }),
    c.num("win_pct", { label: "Win %", digits: 3 }),
    c.num("games_behind", { label: "GB", digits: 1 }),
    c.colorPills("point_diff", { label: "+/-", digits: 0, domain: [-700, 700] }),
  ])
  .groupBy("conference")
  .titleHeader("B.League", { kicker: "Japan 2025-26", subtitle: "The top eight of each conference" })
  .sourceNote("Source: bleague.jp via hoopR")
  .theme("athletic")
  .build();
export default await renderHTMLAsync(spec, rows);
