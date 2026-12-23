import { CFL_STANDINGS_2021_2022 } from "@sportsdataverse/examples/data";
import { defineTable } from "@sportsdataverse/sdvtables";
import { renderHTMLAsync } from "@sportsdataverse/sdvtables/html";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "CFL standings: 2022 by division, with logos and a shaded point differential",
  tags: ["table", "recipe", "logo", "groupBy", "colorPills", "cfl"],
} satisfies ExampleMeta;

const rows = CFL_STANDINGS_2021_2022.filter((t) => t.season === 2022).map((t) => ({
  ...t,
  points: 2 * t.wins + t.ties,
  diff: t.points_for - t.points_against,
}));
const spec = defineTable<(typeof rows)[number]>()
  .columns((c) => [
    c.logo("team_id", { league: "cfl", idSystem: "team_id", label: "" }),
    c.text("team", { label: "Team" }),
    c.int("wins", { label: "W" }),
    c.int("losses", { label: "L" }),
    c.int("points", { label: "PTS" }),
    c.int("points_for", { label: "PF" }),
    c.int("points_against", { label: "PA" }),
    c.colorPills("diff", { label: "+/-", digits: 0, domain: [-250, 250] }),
  ])
  .groupBy("division")
  .titleHeader("Canadian Football League", { kicker: "2022", subtitle: "Regular season" })
  .sourceNote("Source: ESPN")
  .theme("athletic")
  .build();
export default await renderHTMLAsync(spec, rows);
