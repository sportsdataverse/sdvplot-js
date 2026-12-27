import { expect, test } from "vitest";
import { flagFootballField } from "../../src/flag_football/field.js";
import type { FLAG_FOOTBALL_DISPLAY_RANGES } from "../../src/flag_football/types.js";
import { surface } from "../../src/index.js";
import type { TextFeature } from "../../src/scene.js";
import { FLAG_FOOTBALL_LEAGUES, FLAG_FOOTBALL_SPECS } from "../../src/specs/flag_football.js";

const IFAF = FLAG_FOOTBALL_SPECS.ifaf;
const NFL = FLAG_FOOTBALL_SPECS.nfl_flag;
type Args = Parameters<typeof flagFootballField>;
const named = (name: string, ...args: Args) =>
  flagFootballField(...args).features.filter((f) => f.name === name);
const texts = (...args: Args) =>
  flagFootballField(...args).features.filter((f): f is TextFeature => f.kind === "text");

test("IFAF 5v5: R's full box, one draw order, numbers over their transparent boxes", () => {
  const s = flagFootballField("IFAF");
  expect(s).toMatchObject({ sport: "flag_football", league: "ifaf", units: "yd", origin: "center" });
  const pad = IFAF.boundary_line_thickness + IFAF.extra_apron_padding;
  const hx = IFAF.field_length / 2 + IFAF.endzone_length + pad;
  const hy = IFAF.field_width / 2 + pad;
  expect(s.bbox).toEqual([-hx, -hy, hx, hy].map((v) => expect.closeTo(v, 12)));
  expect(s.features.every((f, i) => f.zIndex === i)).toBe(true);
  expect(s.features[0]?.name).toBe("field_apron");
  expect(s.background).toBeUndefined();
  const i = s.features.findIndex((f) => f.kind === "text");
  expect(s.features[i - 1]).toMatchObject({ name: "yard_number_box", fill: "#ffffff00" });
});

test("every league is its rule book's size, in yards", () => {
  const size = (l: string) => {
    const [x0, y0, x1, y1] = flagFootballField(l, {
      displayRange: "in bounds only",
      updates: { boundary_line_thickness: 0, endzone_length: 0 },
    }).bbox;
    return [x1 - x0, y1 - y0].map((v) => Math.round(v * 100) / 100);
  };
  expect(Object.fromEntries(FLAG_FOOTBALL_LEAGUES.map((l) => [l, size(l)]))).toEqual({
    custom: [0, 0],
    ifaf: [50, 25],
    ifaf7: [50, 30],
    nfhs_a: [80, 40],
    nfhs_b: [100, 40],
    nfhs_c: [100, 53.33],
    nfhs_d: [80, 53.33],
    nfl_flag: [50, 30],
  });
});

test("display ranges: halves split at midfield, spellings agree, unknown inputs throw", () => {
  const box = (displayRange: (typeof FLAG_FOOTBALL_DISPLAY_RANGES)[number]) =>
    flagFootballField("nfl_flag", { displayRange }).bbox;
  const [x0, y0, x1, y1] = box("full");
  for (const r of ["offense", "offence", "offensive_half_field"] as const)
    expect(box(r)).toEqual([0, y0, x1, y1]);
  for (const r of ["defense", "defence", "defensive_half_field"] as const)
    expect(box(r)).toEqual([x0, y0, 0, y1]);
  expect(box("in_bounds_only")).toEqual(box("in bounds only"));
  expect(() => flagFootballField("ifaf", { displayRange: "red zone" as never })).toThrow(
    /Unknown flag football display range "red zone"/,
  );
  // the NFL's own field is football's: flag's league is nfl_flag
  expect(() => flagFootballField("nfl")).toThrow(/Unknown flag football league "nfl".*nfl_flag/);
});

test("distances are from the goal line on both halves; midfield is drawn once, past midfield not at all", () => {
  const xs = (d: readonly number[]) =>
    named("yard_line", "nfl_flag", { updates: { yard_line_distances: d } }).map((f) =>
      f.kind === "polygon" ? (f.points[0]![0] + f.points[2]![0]) / 2 : Number.NaN,
    );
  expect(xs([5])).toEqual([expect.closeTo(20, 12), expect.closeTo(-20, 12)]);
  expect(xs([25])).toEqual([expect.closeTo(0, 12)]);
  expect(xs([30])).toEqual([]);
  expect(named("yard_line", "nfl_flag")).toHaveLength(
    NFL.yard_line_distances.reduce((n, d) => n + (d === 25 ? 1 : d < 25 ? 2 : 0), 0),
  );
});

test("yard numbers face their own sideline and count yards whatever the units", () => {
  const t = texts("ifaf");
  expect(t).toHaveLength(4 * IFAF.number_distances.length);
  expect(t.map((f) => f.rotation)).toEqual(t.map((f) => (f.y > 0 ? 180 : 0)));
  expect(new Set(t.map((f) => f.text))).toEqual(new Set(IFAF.number_distances.map(String)));
  expect(t[0]?.fitBox).toEqual([IFAF.number_width, IFAF.number_height]);

  const ft = texts("ifaf", { units: "ft" });
  expect(ft.map((f) => f.text)).toEqual(t.map((f) => f.text));
  expect(ft[0]?.x).toBeCloseTo((t[0]?.x ?? 0) * 3, 10);
  expect(ft[0]?.fitBox[1]).toBeCloseTo(3 * IFAF.number_height, 12);

  // a field described in feet still has a tick each yard and yard labels
  const scaled = Object.fromEntries(
    Object.entries(IFAF)
      .filter(([, v]) => typeof v !== "string")
      .map(([k, v]) => [k, Array.isArray(v) ? v.map((x) => x * 3) : Number(v) * 3]),
  );
  const updates = { ...scaled, field_units: "ft" as never };
  expect(texts("ifaf", { updates }).map((f) => f.text)).toEqual(t.map((f) => f.text));
  expect(named("yard_tick", "ifaf", { updates })).toHaveLength(named("yard_tick", "ifaf").length);
});

test("no-run dashes are symmetric and stay on the field; none without a dash", () => {
  const ys = named("no_run_zone_dash", "nfl_flag").flatMap((f) =>
    f.kind === "polygon" ? f.points.map(([, y]) => y) : [],
  );
  expect(ys.length).toBeGreaterThan(0);
  expect(Math.max(...ys)).toBeLessThanOrEqual(NFL.field_width / 2);
  expect(Math.min(...ys)).toBeCloseTo(-Math.max(...ys), 12);
  const none = { no_run_dash_length: 0, no_run_dash_breaks: 0 };
  expect(named("no_run_zone_dash", "nfl_flag", { updates: none })).toEqual([]);
});

test("colours, background and custom", () => {
  const s = surface("flag_football", "ifaf", {
    colorUpdates: { endzone: "#ff0000", plot_background: "#000000" },
  });
  expect(s.background).toBe("#000000");
  const ends = s.features.filter((f) => f.name === "endzone");
  expect(ends.map((f) => f.fill)).toEqual(["#ff0000", "#ff0000"]);

  // custom has no units: yards here, the unit R labels it in
  expect(flagFootballField("custom").units).toBe("yd");
  const own = { field_length: 40, field_width: 20, endzone_length: 8 };
  expect(flagFootballField("custom", { updates: own }).bbox).toEqual([-28, -10, 28, 10]);
  expect(flagFootballField("custom", { updates: own, units: "ft" }).bbox).toEqual([-84, -30, 84, 30]);
});
