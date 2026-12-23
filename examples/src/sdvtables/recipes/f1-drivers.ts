import { F1_DRIVERS_2026 } from "@sportsdataverse/examples/data";
import { defineTable } from "@sportsdataverse/sdvtables";
import { renderHTMLAsync } from "@sportsdataverse/sdvtables/html";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "Formula 1 drivers: the 2026 top ten with constructor logos",
  tags: ["table", "recipe", "logo", "f1"],
} satisfies ExampleMeta;

const rows = F1_DRIVERS_2026.slice(0, 10);
const spec = defineTable<(typeof rows)[number]>()
  .columns((c) => [
    c.logo("team_id", { league: "f1", idSystem: "team_id", label: "" }),
    c.text("driver", { label: "Driver" }),
    c.int("points", { label: "PTS" }),
    c.int("wins", { label: "Wins" }),
    c.int("podiums", { label: "Podiums" }),
    c.int("first_on_grid", { label: "First on grid" }),
    c.int("not_classified", { label: "Not classified" }),
  ])
  .titleHeader("Formula 1's top ten", { kicker: "2026", subtitle: "Grands Prix only, all 23 rounds" })
  .sourceNote("Source: Jolpica")
  .theme("athletic")
  .build();
export default await renderHTMLAsync(spec, rows);
