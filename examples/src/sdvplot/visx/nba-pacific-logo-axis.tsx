import { NBA_STANDINGS } from "@sportsdataverse/examples/data";
import { loadLeague } from "@sportsdataverse/sdvplot";
import { logoTick, teamColorPalette } from "@sportsdataverse/sdvplot/visx";
import { AxisBottom, AxisLeft } from "@visx/axis";
import { Group } from "@visx/group";
import { scaleBand, scaleLinear } from "@visx/scale";
import { Bar } from "@visx/shape";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "visx: Pacific Division wins, logos on the axis and team-coloured bars on a dark chart",
  tags: ["react", "visx", "logoTick", "teamColorPalette", "dark", "nba"],
} satisfies ExampleMeta;

await loadLeague("nba");
// The Pacific Division, 2023-24 (stats.nba.com): `team` is the nickname ("Lakers"), which sdvplot resolves.
const background = "#181a1b";
const teams = [...NBA_STANDINGS].sort((a, b) => b.wins - a.wins);
// with `background`, a team colour too dark to read on it (3:1) gives way to its other colour, or is lightened
const colors = teamColorPalette(
  "nba",
  teams.map((t) => t.team),
  { background },
);

const [width, height] = [520, 320];
const margin = { top: 16, right: 16, bottom: 56, left: 36 };
const x = scaleBand<string>({
  domain: teams.map((t) => t.team),
  range: [0, width - margin.left - margin.right],
  padding: 0.25,
});
const y = scaleLinear<number>({ domain: [0, 60], range: [height - margin.top - margin.bottom, 0] });

export default (
  <div style={{ background, padding: 8, width }}>
    <svg role="img" aria-label="Pacific Division wins" width={width} height={height}>
      <Group left={margin.left} top={margin.top}>
        {teams.map((t, i) => (
          <Bar
            key={t.team}
            x={x(t.team)}
            y={y(t.wins)}
            width={x.bandwidth()}
            height={y(0) - y(t.wins)}
            fill={colors[i]}
          />
        ))}
        <AxisLeft
          scale={y}
          stroke="#c8c6c3"
          tickStroke="#c8c6c3"
          tickLabelProps={{ fill: "#c8c6c3", fontSize: 11 }}
        />
        <AxisBottom
          scale={x}
          top={y(0)}
          stroke="#c8c6c3"
          hideTicks
          tickComponent={logoTick({ league: "nba", size: 36, variant: "dark" })}
          tickLabelProps={{ fill: "#c8c6c3" }}
        />
      </Group>
    </svg>
  </div>
);
