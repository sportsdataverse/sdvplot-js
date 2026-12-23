import * as Plot from "@observablehq/plot";
import { ATP_TOP_TEN_2026 } from "@sportsdataverse/examples/data";
import { headshots } from "@sportsdataverse/sdvplot/plot";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "ATP top ten: a photo at each bar's end, or a flag where ESPN has no photo",
  tags: ["plot", "headshots", "tennis"],
} satisfies ExampleMeta;

type Player = (typeof ATP_TOP_TEN_2026)[number];
const at = (p: Player) => p.points + 600;
export default Plot.plot({
  width: 640,
  height: 480,
  marginLeft: 130,
  x: { label: "Ranking points →", grid: true, domain: [0, 11500] },
  y: { label: null, domain: ATP_TOP_TEN_2026.map((p) => p.player), tickSize: 0 },
  caption: "Rankings of December 17, 2026. Data: ESPN",
  marks: [
    Plot.barX(ATP_TOP_TEN_2026, { x: "points", y: "player", fill: "#3a6ea8" }),
    headshots(
      ATP_TOP_TEN_2026.filter((p) => p.photo),
      { league: "tennis", x: at, y: "player", player: "player_id", height: 0.085 },
    ),
    // any image can stand in for a missing photo
    Plot.image(
      ATP_TOP_TEN_2026.filter((p) => !p.photo),
      { x: at, y: "player", src: "flag", width: 28 },
    ),
  ],
});
