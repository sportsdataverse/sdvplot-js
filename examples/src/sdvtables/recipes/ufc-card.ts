import { UFC_335_MAIN_CARD } from "@sportsdataverse/examples/data";
import { defineTable } from "@sportsdataverse/sdvtables";
import { renderHTMLAsync } from "@sportsdataverse/sdvtables/html";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "UFC 335's main card: winner and loser photos, result, round and time",
  tags: ["table", "recipe", "headshot", "ufc", "mma"],
} satisfies ExampleMeta;

// ESPN writes a knockout or technical knockout as "Kotko".
const rows = UFC_335_MAIN_CARD.map((b) => ({ ...b, result: b.result === "Kotko" ? "KO/TKO" : b.result }));
const spec = defineTable<(typeof rows)[number]>()
  .columns((c) => [
    c.text("weight", { label: "" }),
    c.headshot("winner_id", { league: "mma", label: "", height: 40 }),
    c.text("winner", { label: "Winner" }),
    c.headshot("loser_id", { league: "mma", label: "", height: 40 }),
    c.text("loser", { label: "Loser" }),
    c.text("result", { label: "Result" }),
    c.int("round", { label: "Round" }),
    c.text("time", { label: "Time" }),
  ])
  .titleHeader("UFC 335", { kicker: "December 12, 2026", subtitle: "Main card" })
  .sourceNote("Source: ESPN")
  .theme("athletic")
  .build();
export default await renderHTMLAsync(spec, rows);
