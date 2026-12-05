import { STANDINGS } from "@sportsdataverse/examples/data";
import { loadLeague } from "@sportsdataverse/sdvplot";
import { logoMark } from "@sportsdataverse/sdvplot/visx";
import { AxisBottom, AxisLeft } from "@visx/axis";
import { GridColumns, GridRows } from "@visx/grid";
import { Group } from "@visx/group";
import { scaleLinear } from "@visx/scale";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "visx: AFC points scored against points allowed, a logo for each team",
  tags: ["react", "visx", "logoMark", "nfl"],
} satisfies ExampleMeta;

await loadLeague("nfl");
const [width, height] = [520, 400];
const margin = { top: 16, right: 24, bottom: 44, left: 48 };
const inner = { w: width - margin.left - margin.right, h: height - margin.top - margin.bottom };
const x = scaleLinear<number>({ domain: [270, 540], range: [0, inner.w] });
// fewer points allowed is better: the axis runs downward
const y = scaleLinear<number>({ domain: [290, 450], range: [0, inner.h] });
const logo = logoMark({ team: "team", league: "nfl", size: 32 });

export default (
  <svg role="img" aria-label="Points for against points against" width={width} height={height}>
    <Group left={margin.left} top={margin.top}>
      <GridRows scale={y} width={inner.w} stroke="#e2e2e2" />
      <GridColumns scale={x} height={inner.h} stroke="#e2e2e2" />
      {STANDINGS.map((r) => (
        <g key={r.team}>{logo({ x: x(r.pf), y: y(r.pa), datum: r })}</g>
      ))}
      <AxisLeft scale={y} label="Points against" />
      <AxisBottom scale={x} top={inner.h} label="Points for" />
    </Group>
  </svg>
);
