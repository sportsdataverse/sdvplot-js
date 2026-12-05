import { SDVJS_NBA_BOX_401585607, type SdvjsBoxRow } from "@sportsdataverse/examples/data";
import { createTable, defineTable } from "@sportsdataverse/sdvtables";
import { hydrate, prepare, renderHTML } from "@sportsdataverse/sdvtables/html";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "sportsdataverse-js box score: Toronto at Orlando as a table with logos and headshots",
  tags: ["table", "interactive", "logo", "headshot", "colorRanks", "sportsdataverse-js", "nba"],
} satisfies ExampleMeta;

// ESPN's box score through sportsdataverse-js: `team_id` ("19") and `athlete_id` are ESPN ids as decimal strings.
const spec = defineTable<SdvjsBoxRow>()
  .columns((c) => [
    c.headshot("athlete_id", { league: "nba", label: "", sortable: false }),
    c.logo("team_id", { league: "nba", idSystem: "espn", label: "", sortable: false }),
    c.text("player", { filterable: true }),
    c.int("minutes", { label: "MIN" }),
    c.colorRanks("points", { label: "PTS" }),
    c.int("rebounds", { label: "REB" }),
    c.int("assists", { label: "AST" }),
  ])
  .title("Toronto at Orlando")
  .subtitle("17 March 2024; Orlando won 111-96")
  .sourceNote("Source: ESPN summary, boxscore_player, through sportsdataverse-js")
  .theme("athletic")
  .rowKey("athlete_id")
  .build();
await prepare(spec);
// click a header to sort, type in the Player box to filter
const table = createTable(spec, [...SDVJS_NBA_BOX_401585607], { sort: { col: "points", dir: "desc" } });
const host = document.createElement("div");
host.innerHTML = renderHTML(table);
hydrate(host.querySelector(".sdvt") as Element, table);
export default host;
