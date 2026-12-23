import * as Plot from "@observablehq/plot";
import { GOLF_LEADERS_2026, GOLF_LEAD_HELD_2015_2025 } from "@sportsdataverse/examples/data";
import { headshots } from "@sportsdataverse/sdvplot/plot";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "How safe is a 54-hole lead? Golfers a round from winning, by the size of the lead",
  tags: ["plot", "headshots", "recipe", "golf"],
} satisfies ExampleMeta;

const names = ["1 shot", "2 shots", "3 shots", "4 shots", "5 or more"];
const label = (shots: number) => names[Math.min(shots, 5) - 1];
const held = GOLF_LEAD_HELD_2015_2025.map((r) => ({ ...r, size: label(r.shots), rate: r.won / r.leaders }));
const ones = GOLF_LEADERS_2026.filter((l) => l.lead === 1);
// The 2026 leaders by two or more take seats beside their bar, winners first.
const seats = held.slice(1).flatMap((r) =>
  GOLF_LEADERS_2026.filter((l) => label(l.lead) === r.size)
    .sort((a, b) => Number(b.won) - Number(a.won) || a.player.localeCompare(b.player))
    .map((l, i) => ({ ...l, size: r.size, at: 1.58 + 0.27 * i })),
);
const faces = (won: boolean, opacity: number) =>
  headshots(
    seats.filter((l) => l.photo && l.won === won),
    { league: "golf", x: "at", y: "size", player: "player_id", title: "player", height: 0.115, opacity },
  );
const heading = { frameAnchor: "top-left", dy: -18, fontWeight: "bold" } as const;
export default Plot.plot({
  width: 820,
  height: 440,
  marginLeft: 70,
  marginTop: 40,
  x: { domain: [0, 3.65], ticks: [0, 0.5, 1], tickFormat: "%", label: null },
  y: { domain: names, label: null, tickSize: 0 },
  caption: "PGA Tour stroke play. Data: ESPN",
  marks: [
    Plot.text(["Leaders who won, 2015 to 2025"], heading),
    Plot.text(["The 2026 leaders (faded: lost)"], { ...heading, dx: 295 }),
    Plot.barX(held, {
      x: "rate",
      y: "size",
      fill: (r: { shots: number }) => (r.shots >= 4 ? "#2a6f4e" : "#b9c9bf"),
    }),
    Plot.text(held, {
      x: "rate",
      y: "size",
      text: (r: { rate: number; leaders: number }) => `${(100 * r.rate).toFixed(0)}% of ${r.leaders}`,
      textAnchor: "start",
      dx: 6,
    }),
    Plot.text([`${ones.filter((l) => l.won).length} of ${ones.length} one-shot leaders won`], {
      x: 1.45,
      y: () => names[0],
      textAnchor: "start",
    }),
    faces(true, 1),
    faces(false, 0.3),
    Plot.text(
      seats.filter((l) => !l.photo),
      { x: "at", y: "size", text: (l: { player: string }) => l.player.replace(" ", "\n"), fill: "#999" },
    ),
  ],
});
