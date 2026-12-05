import * as Plot from "@observablehq/plot";
import { SDVJS_NBA_SHOTS_401585607, type SdvjsShot } from "@sportsdataverse/examples/data";
import { loadLeague, teamColorsSync } from "@sportsdataverse/sdvplot";
import { shotZones, surface } from "@sportsdataverse/sdvplot/plot";
import { diffScale, shrunkDiff, statsByZone } from "@sportsdataverse/sdvplot/shots";
import { type BasketballZone, basketballZones } from "@sportsdataverse/sporty";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "sportsdataverse-js play-by-play: Toronto at Orlando's shots by zone, against the game's own rate",
  tags: ["plot", "shots", "shotZones", "statsByZone", "shrunkDiff", "sportsdataverse-js", "nba"],
} satisfies ExampleMeta;

await loadLeague("nba");
// The shots are ESPN's `plays` rows from sportsdataverse-js, `team_id` the shooting team's ESPN id ("19" Orlando, "28"
// Toronto). Each zone is filled by its FG% minus the game's FG% (both teams), shrunk toward it by 25 attempts.
const all = SDVJS_NBA_SHOTS_401585607;
const gameZones = statsByZone(all);
const colour = diffScale();
const court = surface("nba", { displayRange: "defense", rotation: 90 });

const panel = (id: string, name: string): HTMLDivElement => {
  const shots: readonly SdvjsShot[] = all.filter((s) => s.team_id === id);
  const stats = statsByZone(shots);
  const diff = (z: BasketballZone): number | null => {
    const rate = gameZones[z].fgPct;
    return rate === null ? null : shrunkDiff(stats[z].makes, stats[z].attempts, rate);
  };
  const div = document.createElement("div");
  div.append(
    Plot.plot({
      ...court.scales,
      width: 420,
      caption: `${name}: ${shots.length} shots`,
      marks: [
        ...court.marks,
        ...shotZones(basketballZones("nba", { scale: 10, top: 350 }), {
          fill: (z) => colour(diff(z)),
          text: (z) => `${stats[z].makes}/${stats[z].attempts}`,
          frame: "nba-legacy-vertical",
          stats,
          tip: true,
        }),
      ],
    }),
  );
  div.style.borderTop = `4px solid ${teamColorsSync("nba", id, { idSystem: "espn" }) ?? "#888"}`;
  return div;
};

const charts = document.createElement("div");
charts.style.cssText = "display: flex; flex-wrap: wrap; gap: 16px";
charts.append(panel("19", "Orlando"), panel("28", "Toronto"));
export default charts;
