import { AFC_WEEKS_2024 } from "@sportsdataverse/examples/data";
import { loadLeague } from "@sportsdataverse/sdvplot";
import { logoMark, teamColorPalette } from "@sportsdataverse/sdvplot/visx";
import { AxisBottom, AxisLeft } from "@visx/axis";
import { GridRows } from "@visx/grid";
import { Group } from "@visx/group";
import { scaleLinear } from "@visx/scale";
import { LinePath } from "@visx/shape";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "visx: the AFC West's 2024 win totals week by week, a logo at the end of each line",
  tags: ["react", "visx", "logoMark", "teamColorPalette", "nfl"],
} satisfies ExampleMeta;

await loadLeague("nfl");
// Wins so far after each week's game (a positive margin is a win), from the 2024 results; the bye week has no point.
const west = AFC_WEEKS_2024.filter((t) => ["KC", "LAC", "DEN", "LV"].includes(t.team));
const colors = teamColorPalette(
  "nfl",
  west.map((t) => t.team),
);
const series = west.map(({ team, margins }, i) => {
  let wins = 0;
  return {
    team,
    color: colors[i] ?? "#808080",
    rows: margins.flatMap((m, week) => {
      if (m === null) return [];
      wins += m > 0 ? 1 : 0;
      return [{ week: week + 1, wins, team }];
    }),
  };
});

const [width, height] = [560, 420];
const margin = { top: 20, right: 40, bottom: 30, left: 32 };
const x = scaleLinear<number>({ domain: [1, 18], range: [0, width - margin.left - margin.right] });
const y = scaleLinear<number>({ domain: [0, 16], range: [height - margin.top - margin.bottom, 0] });
// the series' final point wears the team's logo
const logo = logoMark({ team: "team", league: "nfl", size: 22 });

export default (
  <svg role="img" aria-label="AFC West wins by week" width={width} height={height}>
    <Group left={margin.left} top={margin.top}>
      <GridRows scale={y} width={x.range()[1] ?? 0} stroke="#e2e2e2" />
      {series.map((s) => (
        <LinePath
          key={s.team}
          data={s.rows}
          x={(d) => x(d.week)}
          y={(d) => y(d.wins)}
          stroke={s.color}
          strokeWidth={2}
        />
      ))}
      {series.map((s) => {
        const last = s.rows[s.rows.length - 1];
        return last ? <g key={s.team}>{logo({ x: x(last.week), y: y(last.wins), datum: last })}</g> : null;
      })}
      <AxisLeft scale={y} />
      <AxisBottom scale={x} top={y(0)} tickValues={[1, 6, 12, 18]} />
    </Group>
  </svg>
);
