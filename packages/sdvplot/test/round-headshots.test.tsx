// @vitest-environment jsdom
import * as Plot from "@observablehq/plot";
import * as echarts from "echarts";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { headshotPoints } from "../src/chartjs.js";
import { drawnMarks as echartsMarks, withHeadshots as echartsShots } from "../src/echarts.js";
import { drawnMarks as g2Marks, headshotMark as g2Shot } from "../src/g2.js";
import { InputError, headshotUrl, resetWarnings, setWarningHandler } from "../src/index.js";
import { headshotMarker } from "../src/mui.js";
import { headshots } from "../src/plot/index.js";
import { drawnMarks as plotlyMarks, withHeadshots as plotlyShots } from "../src/plotly.js";
import { Headshot } from "../src/react/index.js";
import { headshotDot } from "../src/recharts.js";
import { headshotDots, withPatterns } from "../src/tanstack.js";
import { drawnMarks } from "../src/testing/index.js";
import { headshotIcons } from "../src/unovis.js";
import { drawnMarks as vegaMarks, withHeadshots as vegaShots } from "../src/vega.js";
import { headshotMark as visxShot } from "../src/visx.js";

// Patrick Mahomes and De'Von Achane by ESPN athlete id (test/d3/faces.test.ts names the source)
const MAHOMES = "3139477";
const ACHANE = "4429160";
const rows = [
  { id: MAHOMES, x: 2, y: 3 },
  { id: ACHANE, x: 8, y: 7 },
];
const URLS = rows.map((r) => headshotUrl(r.id, "nfl") as string);
const PHOTO = "data:image/png;base64,iVBORw0KGgo+/=";
const embed = new Map(URLS.map((u) => [u, PHOTO]));
const RED: Record<string, string> = { [MAHOMES]: "#e31837", [ACHANE]: "#008e97" };
const face = {
  clip: "circle",
  ring: (id: string) => RED[id] as string,
  placeholder: "#d4d4d4",
} as const;
const at = { x: "x", y: "y", player: "id", league: "nfl" } as const;

beforeEach(() => resetWarnings());

const el = (markup: string): Element => {
  const d = document.createElement("div");
  d.innerHTML = markup;
  return d;
};
const num = (e: Element | null, k: string): number => Number(e?.getAttribute(k));
/** One face as SVG: the photo clipped to a circle `d` across at (cx, cy), over its tint, under its ring. */
function expectFace(root: Element, cx: number, cy: number, d: number, ring: string): void {
  const img = root.querySelector("image") as Element;
  const id = /^url\(#(.+)\)$/.exec(img.getAttribute("clip-path") ?? "")?.[1];
  const disc = root.querySelector(`clipPath[id="${id}"] circle`);
  expect([num(disc, "cx"), num(disc, "cy"), num(disc, "r")]).toEqual([cx, cy, d / 2]);
  expect(num(img, "height")).toBeCloseTo(1.15 * d, 3);
  expect(num(img, "y")).toBeCloseTo(cy - 1.05 * (d / 2), 3);
  expect(num(img, "x") + num(img, "width") / 2).toBeCloseTo(cx, 2);
  const beside = Array.from(root.querySelectorAll("circle")).filter(
    (c) => c.parentElement?.tagName !== "clipPath",
  );
  expect(beside.map((c) => c.getAttribute("fill"))).toEqual(["#d4d4d4", "none"]);
  expect(beside[1]?.getAttribute("stroke")).toBe(ring);
}
/** The one-picture form: an SVG data URI holding the photo's own data, its colours for that player. */
function expectPicture(uri: string, id: string): void {
  const head = "data:image/svg+xml,";
  expect(uri.startsWith(head)).toBe(true);
  const svg = new DOMParser().parseFromString(decodeURIComponent(uri.slice(head.length)), "image/svg+xml");
  expect(svg.querySelector("parsererror")).toBeNull();
  expect(svg.querySelector("image")?.getAttribute("href")).toBe(PHOTO);
  const img = svg.querySelector("image");
  expect(num(img, "height")).toBe(115);
  expect(num(img, "y")).toBe(-2.5);
  expect(svg.querySelector("circle[stroke]")?.getAttribute("stroke")).toBe(RED[id]);
}

describe("SVG adapters clip in place", () => {
  test("Observable Plot: one face per row, keyed to its row, with the image's own opacity on tint and ring", () => {
    const plot = Plot.plot({
      width: 200,
      height: 100,
      margin: 0,
      x: { domain: [0, 10] },
      y: { domain: [0, 10] },
      marks: [headshots(rows, { ...at, height: 0.2, alpha: 0.5, ...face })],
    }) as unknown as Element;
    expect(plot.querySelectorAll("clipPath")).toHaveLength(2);
    expect(drawnMarks(plot).map((m) => [m.id, m.x, m.y])).toEqual([
      [MAHOMES, 2, 3],
      [ACHANE, 8, 7],
    ]);
    const rings = Array.from(plot.querySelectorAll("circle[stroke]"));
    expect(rings.map((r) => r.getAttribute("stroke"))).toEqual([RED[MAHOMES], RED[ACHANE]]);
    expect(rings.map((r) => [num(r, "cx"), num(r, "cy"), num(r, "r"), num(r, "opacity")])).toEqual([
      [40, 70, 10, 0.5],
      [160, expect.closeTo(30, 9), 10, 0.5],
    ]);
  });
  test("Observable Plot: a highlight dims the tint and ring with their photo, and rotation keeps them on it", () => {
    const plot = Plot.plot({
      marks: [headshots(rows, { ...at, id: ["a", "b"], rotate: 30, ...face })],
    }) as unknown as Element;
    const image = plot.querySelector("image") as Element;
    for (const c of Array.from(plot.querySelectorAll("circle"))
      .filter((e) => e.closest("clipPath") === null)
      .slice(0, 2)) {
      expect(c.getAttribute("data-sdv-id")).toBe("a");
      expect(c.getAttribute("transform")).toBe(image.getAttribute("transform"));
      expect(c.getAttribute("transform-origin")).toBe(image.getAttribute("transform-origin"));
    }
    expect(drawnMarks(plot)).toHaveLength(2); // the circles are no marks of their own
  });
  test("Observable Plot: the ring follows the player when the link id is another column, and Plot's own clip still passes", () => {
    const o = { width: 200, height: 100, x: { domain: [0, 10] }, y: { domain: [0, 10] } };
    const linked = Plot.plot({
      ...o,
      marks: [headshots(rows, { ...at, id: ["a", "b"], ...face })],
    }) as unknown as Element;
    expect(linked.querySelector("circle[stroke]")?.getAttribute("stroke")).toBe(RED[MAHOMES]);
    const framed = Plot.plot({
      ...o,
      marks: [headshots(rows, { ...at, clip: "frame" })],
    }) as unknown as Element;
    expect(framed.querySelector("clipPath rect")).not.toBeNull();
    expect(framed.querySelectorAll("circle")).toHaveLength(0);
  });
  test.each<[string, () => ReactElement | null]>([
    [
      "visx",
      () =>
        visxShot({ player: "id", league: "nfl", size: 40, ...face })({
          x: 50,
          y: 60,
          datum: rows[0] as object,
        }),
    ],
    [
      "recharts",
      () =>
        headshotDot({ player: "id", league: "nfl", size: 40, ...face })({
          cx: 50,
          cy: 60,
          payload: rows[0] as object,
        }),
    ],
    [
      "mui",
      () =>
        headshotMarker({ players: [MAHOMES], league: "nfl", ...face })({
          seriesId: "s",
          dataIndex: 0,
          x: 50,
          y: 60,
          size: 20,
          color: "red",
          isHighlighted: false,
          isFaded: false,
        } as never),
    ],
  ])("%s: a <g> with the clipped photo, its tint and its ring", (_name, draw) => {
    const root = el(`<svg>${renderToStaticMarkup(draw() as ReactElement)}</svg>`);
    expectFace(root, 50, 60, 40, RED[MAHOMES] as string);
    expect(root.querySelector("image")?.getAttribute("href")).toBe(URLS[0]);
  });
  test("alpha and MUI's handlers go on the whole face, not the photo alone", () => {
    const onClick = () => {};
    const g = headshotMarker({ players: [MAHOMES], league: "nfl", alpha: 0.5, ...face })({
      seriesId: "s",
      dataIndex: 0,
      x: 50,
      y: 60,
      size: 20,
      color: "red",
      isHighlighted: false,
      isFaded: false,
      onClick,
    } as never) as ReactElement<{ opacity: number; onClick: unknown }>;
    expect(g.type).toBe("g");
    expect(g.props.opacity).toBe(0.5);
    expect(g.props.onClick).toBe(onClick);
  });
  // no labels: jsdom cannot measure text
  const axis = { type: "value", min: 0, max: 10, axisLabel: { show: false } } as const;
  test("ECharts draws the photo clipped to its circle, and drawnMarks reads the circle's height", () => {
    const option = echartsShots(
      {
        animation: false,
        xAxis: axis,
        yAxis: axis,
        series: [],
      },
      rows,
      { ...at, height: 0.2, ...face },
    );
    expect(echartsMarks(option)).toEqual([
      [MAHOMES, 2, 3, expect.closeTo(0.2, 9), URLS[0]],
      [ACHANE, 8, 7, expect.closeTo(0.2, 9), URLS[1]],
    ]);
    const chart = echarts.init(null, null, { renderer: "svg", ssr: true, width: 400, height: 300 });
    chart.setOption(option as never);
    const svg = el(chart.renderToSVGString());
    chart.dispose();
    const images = Array.from(svg.querySelectorAll("image"));
    expect(images).toHaveLength(2);
    for (const i of images) expect(i.closest("[clip-path]")).not.toBeNull();
    // a second call on the same axes joins the series, without its colours leaking
    const twice = echartsShots(option, rows, { ...at, clip: "circle" });
    expect(twice.series).toHaveLength(1);
    expect(echartsMarks(twice)).toHaveLength(4);
  });
  test("TanStack: the dot is the circle, its pattern the photo over the tint, under the ring", () => {
    const dots = headshotDots(rows, { ...at, size: 40, ...face });
    expect(dots.map((d) => d.options.r)).toEqual([20, 20]);
    const out = el(withPatterns(() => "<svg></svg>", dots)({}, {}));
    const p = out.querySelector("pattern") as Element;
    expect(Array.from(p.children).map((c) => c.tagName)).toEqual(["rect", "image", "circle"]);
    expect(num(p.querySelector("image"), "height")).toBe(1.15);
    expect(num(p.querySelector("image"), "y")).toBe(-0.025);
    const whole = headshotDots(rows, { ...at, size: 40 });
    expect(whole[0]?.options.id).not.toBe(dots[0]?.options.id); // both can be in one chart's defs
  });
  test("TanStack: two players whose photos are one image keep their own colours", () => {
    const one = new Map(URLS.map((u) => [u, PHOTO]));
    const dots = headshotDots(rows, { ...at, embed: one, ...face });
    expect(dots.map((d) => d.pattern.ring)).toEqual([RED[MAHOMES], RED[ACHANE]]);
    expect(headshotDots(rows, { ...at, embed: one })).toHaveLength(1);
  });
  test("Unovis: a square symbol with the clipped photo, apart from the whole photo's symbol", () => {
    const round = headshotIcons("nfl", [MAHOMES, ACHANE], face);
    const root = el(`<svg>${round.svgDefs}</svg>`);
    expect(root.querySelectorAll("symbol")).toHaveLength(2);
    expectFace(root.querySelector("symbol") as Element, 50, 50, 100, RED[MAHOMES] as string);
    expect(headshotIcons("nfl", [MAHOMES])(MAHOMES)).not.toBe(round(MAHOMES));
  });
});

describe("libraries that take an image by URL get one round picture", () => {
  const vegaSpec = {
    data: { values: rows },
    mark: "point",
    encoding: { x: { field: "x", type: "quantitative" }, y: { field: "y", type: "quantitative" } },
  };
  const figure = { data: [{ type: "scatter", x: [2, 8], y: [3, 7] }], layout: {} };
  const draw: [string, (o: object) => readonly (readonly unknown[])[]][] = [
    ["plotly", (o) => plotlyMarks(plotlyShots(figure as never, rows, { ...at, ...o }) as never)],
    ["vega", (o) => vegaMarks(vegaShots(vegaSpec as never, rows, { ...at, ...o }) as never)],
    ["g2", (o) => g2Marks(g2Shot(rows, { ...at, ...o }))],
  ];
  test.each(draw)("%s", (_name, marks) => {
    const got = marks({ embed, ...face });
    expect(got.map((m) => m.slice(0, 3))).toEqual([
      [MAHOMES, 2, 3],
      [ACHANE, 8, 7],
    ]);
    got.forEach((m, i) => expectPicture(String(m[4]), rows[i]?.id as string));
  });
  test.each(draw)("%s without the photo's data says how to pass it", (_name, marks) => {
    expect(() => marks(face)).toThrow(/pass embed: await embedSources\(urls\).*3139477/);
  });
  test("plotly: a player off the category axis is skipped with a warning, not asked for a photo", () => {
    const spy = vi.fn();
    setWarningHandler(spy);
    const cat = [
      { id: MAHOMES, x: "on", y: 3 },
      { id: ACHANE, x: "off", y: 7 },
    ];
    const got = plotlyShots(
      { data: [{ type: "scatter", x: ["on"], y: [3] }], layout: { xaxis: { type: "category" } } } as never,
      cat,
      { ...at, embed: new Map([[URLS[0] as string, PHOTO]]), ...face },
    );
    setWarningHandler(null);
    expect(plotlyMarks(got as never).map((m) => m[0])).toEqual([MAHOMES]);
    expect(spy).toHaveBeenCalledTimes(1);
  });
  test("a colour cannot close the attribute it is written into", () => {
    const [m] = g2Marks(g2Shot(rows.slice(0, 1), { ...at, embed, clip: "circle", ring: '"/><script>' }));
    expect(decodeURIComponent(String(m?.[4]))).not.toContain("<script>");
  });
});

test("a ring and a tint are each optional, in every adapter", () => {
  const only = { clip: "circle" } as const;
  const circles = (root: Element) =>
    Array.from(root.querySelectorAll("circle")).filter((c) => c.closest("clipPath") === null);
  const plot = Plot.plot({ marks: [headshots(rows, { ...at, ...only })] }) as unknown as Element;
  expect(circles(plot)).toHaveLength(0);
  expect(plot.querySelectorAll("image[clip-path]")).toHaveLength(2);
  const react = visxShot({ player: "id", league: "nfl", ...only })({ x: 5, y: 6, datum: rows[0] as object });
  expect(circles(el(`<svg>${renderToStaticMarkup(react as ReactElement)}</svg>`))).toHaveLength(0);
  expect(circles(el(`<svg>${headshotIcons("nfl", [MAHOMES], only).svgDefs}</svg>`))).toHaveLength(0);
  const [dot] = headshotDots(rows, { ...at, ...only });
  expect(
    el(withPatterns(() => "<svg></svg>", dot ? [dot] : [])({}, {})).querySelector("pattern")?.children,
  ).toHaveLength(1);
  const [m] = g2Marks(g2Shot(rows, { ...at, embed, ...only }));
  expect(decodeURIComponent(String(m?.[4]))).not.toMatch(/stroke|fill-opacity/);
  const option = echartsShots({ series: [] }, rows, { ...at, ...only });
  const series = option.series?.[0] as unknown as {
    data: (string | number)[][];
    renderItem(p: object, a: object): { children: unknown[] };
  };
  const row = series.data[0] as (string | number)[];
  const drawn = series.renderItem(
    { coordSys: { height: 100 } },
    { value: (d: number) => row[d], coord: () => [5, 5] },
  );
  expect(drawn.children).toHaveLength(1);
});

test("<Headshot clip>: a square box cropped to a circle, the ring outside it, the initials box round too", () => {
  const img = el(
    renderToStaticMarkup(
      <Headshot playerId={MAHOMES} league="nfl" height={80} clip="circle" ring="#e31837" />,
    ),
  ).querySelector("img") as HTMLImageElement;
  expect([img.getAttribute("width"), img.getAttribute("height")]).toEqual(["80", "80"]);
  expect(img.style.borderRadius).toBe("50%");
  expect(img.style.objectFit).toBe("cover");
  expect(img.style.boxShadow).toContain("#e31837");
  const box = el(
    renderToStaticMarkup(
      <Headshot playerId="" league="nfl" name="De'Von Achane" fallback="initials" clip="circle" />,
    ),
  ).querySelector("span") as HTMLElement;
  expect([box.style.width, box.style.borderRadius]).toEqual(["60px", "50%"]);
  const tinted = renderToStaticMarkup(
    <Headshot playerId={MAHOMES} league="nfl" clip="circle" placeholder="#d4d4d4" />,
  );
  expect(tinted).toContain("color-mix(in srgb, #d4d4d4 35%, transparent)");
  const whole = renderToStaticMarkup(<Headshot playerId={MAHOMES} league="nfl" ring="red" />);
  expect(whole).not.toContain("style"); // a ring without clip draws nothing
});

test("a clip that is not a circle throws, when the mark is built", () => {
  const bad = { clip: "square" as never };
  const calls: (() => unknown)[] = [
    () => visxShot({ player: "id", league: "nfl", ...bad }),
    () => headshotDot({ player: "id", league: "nfl", ...bad }),
    () => headshotMarker({ players: [], league: "nfl", ...bad }),
    () => headshotDots(rows, { ...at, ...bad }),
    () => headshotIcons("nfl", [MAHOMES], bad),
    () => g2Shot(rows, { ...at, ...bad }),
    () => echartsShots({ series: [] }, rows, { ...at, ...bad }),
  ];
  for (const call of calls) expect(call).toThrow(InputError);
});
