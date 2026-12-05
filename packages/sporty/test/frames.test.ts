import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { type Frame, frameBottomLeft, toSurfaceFrame } from "../src/frames.js";
import { HOCKEY_SPECS } from "../src/specs/hockey.js";
import { rotateCoords } from "../src/transform.js";

// Real PWHL game 42 (2024-03-02): every shot/goal/faceoff/hit with its canvas x/y (fixtures/hockeytech/README.md).
const pwhl42 = JSON.parse(
  readFileSync(new URL("../../../fixtures/hockeytech/pwhl_pbp_42_coords.json", import.meta.url), "utf8"),
) as { event: string; x: number; y: number }[];

test("nba-legacy: (x=0,y=0) is the hoop at (−41.75, 0); nulls pass through (Review Focus 5)", () => {
  const out = toSurfaceFrame(
    [
      { x_legacy: 0, y_legacy: 0 },
      { x_legacy: null, y_legacy: 50 },
    ],
    {
      from: "nba-legacy",
      x: "x_legacy",
      y: "y_legacy",
    },
  );
  expect(out[0]!.surface_x).toBeCloseTo(-41.75, 12);
  expect(out[0]!.surface_y).toBe(0);
  expect(out[1]!.surface_x).toBeCloseTo(-36.75, 12);
  expect(out[1]!.surface_y).toBeNull();
  expect(Number.isNaN(out[1]!.surface_y as number)).toBe(false);
});

test("nba-legacy defaults to x_legacy/y_legacy columns; numeric strings coerce, junk is null", () => {
  const out = toSurfaceFrame(
    [
      { x_legacy: "-224", y_legacy: " 39 " },
      { x_legacy: "", y_legacy: "abc" },
    ],
    { from: "nba-legacy" },
  );
  expect(out[0]!.surface_y).toBeCloseTo(-22.4, 12);
  expect(out[0]!.surface_x).toBeCloseTo(-41.75 + 3.9, 12);
  expect(out[1]).toMatchObject({ surface_x: null, surface_y: null });
});

type Shotchart = { resultSets: { headers: string[]; rowSet: unknown[][] }[] };
/** A committed stats.nba.com shotchartdetail fixture's shots, with the API's own side and zone labels. */
const shotRows = (file: string) => {
  const json = JSON.parse(
    readFileSync(new URL(`../../../fixtures/examples/${file}`, import.meta.url), "utf8"),
  ) as Shotchart;
  const [chart] = json.resultSets;
  const col = (name: string): number => chart!.headers.indexOf(name);
  return chart!.rowSet.map((r) => ({
    area: r[col("SHOT_ZONE_AREA")] as string,
    basic: r[col("SHOT_ZONE_BASIC")] as string,
    x_legacy: r[col("LOC_X")] as number,
    y_legacy: r[col("LOC_Y")] as number,
  }));
};
// Lakers at Nuggets, 2023-10-24, fourth quarter (38 shots; no left-corner three among them)
const nbaShots = shotRows("nba_shotchartdetail_0022300061_q4.json");
// One Left Corner 3 and one Right Corner 3 from nba_api's recorded ShotChartDetail response (fixtures/examples/README.md)
const cornerShots = shotRows("nba_shotchartdetail_corners_1628378.json");

test("nba-legacy-vertical: a missing or non-numeric coordinate gives null, never NaN", () => {
  const out = toSurfaceFrame(
    [{ x_legacy: null, y_legacy: 50 }, { y_legacy: 50 }, { x_legacy: "abc", y_legacy: null }],
    { from: "nba-legacy-vertical" },
  );
  expect(out.map((r) => [r.surface_x, r.surface_y])).toEqual([
    [null, -36.75],
    [null, -36.75],
    [null, null],
  ]);
});

test("nba-legacy-vertical is nba-legacy rotated by a scene's rotation: 90, on every real row", () => {
  expect(rotateCoords([[1, 0]], 90)[0]![0]).toBeCloseTo(0, 12); // counter-clockwise, y up: (1, 0) -> (0, 1)
  expect(rotateCoords([[1, 0]], 90)[0]![1]).toBeCloseTo(1, 12);
  const flat = toSurfaceFrame(nbaShots, { from: "nba-legacy" });
  const vertical = toSurfaceFrame(nbaShots, { from: "nba-legacy-vertical" });
  expect(nbaShots).toHaveLength(38);
  flat.forEach((p, i) => {
    const [x, y] = rotateCoords([[p.surface_x!, p.surface_y!]], 90)[0]!;
    expect(vertical[i]!.surface_x).toBeCloseTo(x, 12);
    expect(vertical[i]!.surface_y).toBeCloseTo(y, 12);
  });
});

test("a shot stats.nba.com calls left or right lands on that side of the shooter facing the basket, in both nba frames", () => {
  const sided = [...nbaShots, ...cornerShots].filter((s) => /^(Left|Right) Side/.test(s.area));
  expect(sided.filter((s) => s.area.startsWith("Left")).length).toBeGreaterThanOrEqual(6);
  expect(sided.filter((s) => s.area.startsWith("Right")).length).toBeGreaterThanOrEqual(9);
  expect(sided.filter((s) => s.basic === "Left Corner 3").map((s) => s.x_legacy)).toEqual([-230]);
  expect(sided.filter((s) => s.basic === "Right Corner 3").map((s) => s.x_legacy)).toEqual([234, 233]);
  const flat = toSurfaceFrame(sided, { from: "nba-legacy" });
  const vertical = toSurfaceFrame(sided, { from: "nba-legacy-vertical" });
  sided.forEach((s, i) => {
    const right = s.area.startsWith("Right");
    // Hoop on the left (x = -41.75), y up: a shooter facing it has their right toward +y.
    expect(Math.sign(flat[i]!.surface_y!)).toBe(right ? 1 : -1);
    // Hoop at the bottom (y = -41.75): a shooter facing it has their right toward screen left.
    expect(Math.sign(vertical[i]!.surface_x!)).toBe(right ? -1 : 1);
  });
});

test("bottom-left(200,85): (100, 42.5) is centre ice", () => {
  expect(toSurfaceFrame([{ x: 100, y: 42.5 }], { from: frameBottomLeft(200, 85) })[0]).toMatchObject({
    surface_x: 0,
    surface_y: 0,
  });
});

test("hockeytech, real PWHL game 42: the 8 centre-ice faceoffs at (300,150) map to (0,0)", () => {
  const centre = pwhl42.filter((e) => e.event === "faceoff" && e.x === 300 && e.y === 150);
  expect(centre).toHaveLength(8);
  for (const r of toSurfaceFrame(centre, { from: "hockeytech" })) {
    expect(r).toMatchObject({ surface_x: 0, surface_y: 0 });
  }
});

test("hockeytech, real PWHL game 42: all 139 events, extremes included, land inside the PWHL rink", () => {
  const { rink_length, rink_width, corner_radius } = HOCKEY_SPECS.pwhl;
  const hx = rink_length / 2;
  const hy = rink_width / 2;
  // Inside the boards: the rectangle with its corners rounded at corner_radius.
  const inside = (x: number, y: number): boolean =>
    Math.abs(x) <= hx &&
    Math.abs(y) <= hy &&
    Math.hypot(
      Math.max(Math.abs(x) - (hx - corner_radius), 0),
      Math.max(Math.abs(y) - (hy - corner_radius), 0),
    ) <= corner_radius;
  const out = toSurfaceFrame(pwhl42, { from: "hockeytech" });
  expect(out).toHaveLength(139);
  for (const r of out) expect(inside(r.surface_x!, r.surface_y!), JSON.stringify(r)).toBe(true);
  // The observed extremes: x 9..589, y 3..297 (all four are hits along the boards).
  const xs = pwhl42.map((e) => e.x);
  const ys = pwhl42.map((e) => e.y);
  expect([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]).toEqual([9, 589, 3, 297]);
  const ext = toSurfaceFrame(
    [
      { x: 9, y: 75 },
      { x: 589, y: 213 },
      { x: 507, y: 3 },
      { x: 105, y: 297 },
    ],
    { from: "hockeytech" },
  );
  expect(ext[0]!.surface_x).toBeCloseTo(-97, 12);
  expect(ext[1]!.surface_x).toBeCloseTo(96.333333333333, 9);
  expect(ext[2]!.surface_y).toBeCloseTo(41.65, 12);
  expect(ext[3]!.surface_y).toBeCloseTo(-41.65, 12);
});

test('the 850x400 "hockeytech-a" frame is gone: a type error, and a throw at runtime', () => {
  // @ts-expect-error -- no HockeyTech feed ships an 850x400 canvas; "hockeytech" is the only HockeyTech frame
  expect(() => toSurfaceFrame([{ x: 425, y: 200 }], { from: "hockeytech-a" })).toThrow(TypeError);
});

test("hockeytech: centre (300,150) -> (0,0); right edge (600,150) -> (100,0); top-left (0,0) -> (-100, 42.5)", () => {
  const out = toSurfaceFrame(
    [
      { x: 300, y: 150 },
      { x: 600, y: 150 },
      { x: 0, y: 0 },
    ],
    { from: "hockeytech" },
  );
  expect(out[0]).toMatchObject({ surface_x: 0, surface_y: 0 });
  expect(out[1]).toMatchObject({ surface_x: 100, surface_y: 0 });
  expect(out[2]!.surface_x).toBeCloseTo(-100, 12);
  expect(out[2]!.surface_y).toBeCloseTo(42.5, 12);
});

test("espn-football-0-100: yardline 25 -> surface_x -25; y passes through", () => {
  const out = toSurfaceFrame(
    [
      { x: 25, y: 10 },
      { x: null, y: 3 },
    ],
    { from: "espn-football-0-100" },
  );
  expect(out[0]).toMatchObject({ surface_x: -25, surface_y: 10 });
  expect(out[1]).toMatchObject({ surface_x: null, surface_y: 3 });
});

test("custom Frame receives the {x, y} view of the chosen columns", () => {
  const f: Frame = { x: (r) => (r.x as number) * 2, y: (r) => (r.y as number) + 1, description: "test" };
  const out = toSurfaceFrame([{ px: 3, py: 4, keep: "me" }], { from: f, x: "px", y: "py" });
  expect(out[0]).toMatchObject({ surface_x: 6, surface_y: 5, keep: "me" });
});

test("out renames output columns; input rows are not mutated", () => {
  const rows = [{ x: 300, y: 150 }];
  const out = toSurfaceFrame(rows, { from: "hockeytech", out: { x: "sx" } });
  expect(out[0]).toMatchObject({ sx: 0, surface_y: 0 });
  expect(out[0]).not.toHaveProperty("surface_x");
  expect(out).not.toBe(rows);
  expect(out[0]).not.toBe(rows[0]);
  expect(rows[0]).toEqual({ x: 300, y: 150 });
});
