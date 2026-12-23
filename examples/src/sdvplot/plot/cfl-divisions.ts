import * as Plot from "@observablehq/plot";
import { CFL_STANDINGS_2021_2022 } from "@sportsdataverse/examples/data";
import { loadLeague } from "@sportsdataverse/sdvplot";
import { logos, surface } from "@sportsdataverse/sdvplot/plot";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "The CFL's nine teams on its own field, West on the left and East on the right",
  tags: ["plot", "surface", "logos", "cfl"],
} satisfies ExampleMeta;

await loadLeague("cfl");
// A spot for each team in the field's own yards, with midfield at zero: five in the West, four in the East.
const spots = {
  West: [
    [-44, 15],
    [-44, -15],
    [-27, 0],
    [-12, 15],
    [-12, -15],
  ],
  East: [
    [12, 15],
    [12, -15],
    [40, 15],
    [40, -15],
  ],
} as const;
const teams = CFL_STANDINGS_2021_2022.filter((t) => t.season === 2022);
const placed = (["West", "East"] as const).flatMap((division) =>
  teams
    .filter((t) => t.division === division)
    .sort((a, b) => a.team.localeCompare(b.team))
    .map((t, i) => ({ ...t, x: spots[division][i]?.[0] ?? 0, y: spots[division][i]?.[1] ?? 0 })),
);
const field = surface("cfl");
export default Plot.plot({
  ...field.scales,
  width: 760,
  marks: [
    ...field.marks,
    logos(placed, { league: "cfl", idSystem: "team_id", x: "x", y: "y", team: "team_id", height: 0.24 }),
  ],
});
