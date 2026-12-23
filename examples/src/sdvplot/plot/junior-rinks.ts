import * as Plot from "@observablehq/plot";
import { CHL_TEAMS_2026 } from "@sportsdataverse/examples/data";
import { loadLeague } from "@sportsdataverse/sdvplot";
import { surface } from "@sportsdataverse/sdvplot/plot";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "The OHL, WHL and QMJHL rinks, each with its best team's logo at center ice",
  tags: ["plot", "surface", "centerLogo", "hockey", "ohl", "whl", "qmjhl"],
} satisfies ExampleMeta;

const leagues = ["ohl", "whl", "qmjhl"] as const;
await Promise.all(leagues.map((league) => loadLeague(league)));
const plots = leagues.map((league) => {
  // The rows come best win share first within each league.
  const best = CHL_TEAMS_2026.find((t) => t.league === league);
  const rink = surface(league, { team: best?.team_id, centerLogo: true });
  return Plot.plot({
    ...rink.scales,
    width: 360,
    caption: `${league.toUpperCase()}: ${best?.team}`,
    marks: rink.marks,
  });
});
const div = document.createElement("div");
div.style.cssText = "display:flex;flex-wrap:wrap;gap:16px;align-items:end";
div.append(...plots);
export default div;
