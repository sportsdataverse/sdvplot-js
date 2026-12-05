import { STANDINGS } from "@sportsdataverse/examples/data";
import { loadLeague, logoUrlSync } from "@sportsdataverse/sdvplot";
import { embedSources, logoMark } from "@sportsdataverse/sdvplot/visx";
import { AxisBottom, AxisLeft } from "@visx/axis";
import { Group } from "@visx/group";
import { scaleLinear } from "@visx/scale";
import type { ExampleMeta } from "../../contract.js";

export const meta = {
  title: "visx: logos inlined as data URIs, so a saved copy of the SVG shows them offline (embedSources)",
  tags: ["react", "network", "visx", "embedSources", "logoMark", "nfl"],
} satisfies ExampleMeta;

await loadLeague("nfl");
// The AFC West's two teams with 11 or more wins in 2024 (Kansas City 15-2, Los Angeles 11-6; Denver was 10-7).
const rows = STANDINGS.filter((s) => s.division === "West" && s.wins >= 11);

// embedSources fetches each distinct URL once and maps it to a data URI; with `embed`, each <image> carries its
// bytes instead of a link, so the chart's SVG is one self-contained file.
const embed = await embedSources(rows.flatMap((r) => logoUrlSync(r.team, "nfl") ?? []));

const [width, height] = [420, 320];
const margin = { top: 24, right: 32, bottom: 40, left: 44 };
const inner = { w: width - margin.left - margin.right, h: height - margin.top - margin.bottom };
const x = scaleLinear<number>({ domain: [370, 420], range: [0, inner.w] });
const y = scaleLinear<number>({ domain: [290, 340], range: [0, inner.h] });
const logo = logoMark({ team: "team", league: "nfl", size: 64, embed });

export default (
  <svg
    role="img"
    aria-label="The AFC West's two teams with 11 or more wins in 2024, points for and against"
    width={width}
    height={height}
  >
    <Group left={margin.left} top={margin.top}>
      {rows.map((r) => (
        <g key={r.team}>{logo({ x: x(r.pf), y: y(r.pa), datum: r })}</g>
      ))}
      <AxisLeft scale={y} />
      <AxisBottom scale={x} top={inner.h} />
    </Group>
  </svg>
);
