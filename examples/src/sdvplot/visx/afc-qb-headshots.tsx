import { STANDINGS } from "@sportsdataverse/examples/data";
import { headshotMark } from "@sportsdataverse/sdvplot/visx";
import { AxisBottom, AxisLeft } from "@visx/axis";
import { GridColumns, GridRows } from "@visx/grid";
import { Group } from "@visx/group";
import { scaleLinear } from "@visx/scale";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "visx: points scored and allowed in 2024, each team drawn as its starting quarterback's headshot",
  tags: ["react", "visx", "headshotMark", "nfl"],
} satisfies ExampleMeta;

// ESPN headshot URLs are built from the id alone, so no league data has to load first.
const [width, height] = [520, 360];
const margin = { top: 24, right: 32, bottom: 44, left: 48 };
const inner = { w: width - margin.left - margin.right, h: height - margin.top - margin.bottom };
const x = scaleLinear<number>({ domain: [270, 540], range: [0, inner.w] });
const y = scaleLinear<number>({ domain: [280, 450], range: [0, inner.h] }); // points allowed, fewer is higher
const headshot = headshotMark({ player: "qb_espn_id", league: "nfl", size: 40, label: "qb" });

export default (
  <svg
    role="img"
    aria-label="Points scored and allowed, by starting quarterback"
    width={width}
    height={height}
  >
    <Group left={margin.left} top={margin.top}>
      <GridRows scale={y} width={inner.w} stroke="#e2e2e2" />
      <GridColumns scale={x} height={inner.h} stroke="#e2e2e2" />
      {STANDINGS.map((r) => (
        <g key={r.team}>{headshot({ x: x(r.pf), y: y(r.pa), datum: r })}</g>
      ))}
      <AxisLeft scale={y} label="Points against" />
      <AxisBottom scale={x} top={inner.h} label="Points for" />
    </Group>
  </svg>
);
