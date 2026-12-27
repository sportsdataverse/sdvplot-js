import { existsSync, readFileSync, readdirSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { baseballField } from "../src/baseball/field.js";
import { basketballCourt } from "../src/basketball/court.js";
import { curlingSheet } from "../src/curling/sheet.js";
import { flagFootballField } from "../src/flag_football/field.js";
import { footballField } from "../src/football/field.js";
import { hockeyRink } from "../src/hockey/rink.js";
import { lacrosseField } from "../src/lacrosse/field.js";
import type { Scene } from "../src/scene.js";
import { soccerPitch } from "../src/soccer/pitch.js";
import { softballField } from "../src/softball/field.js";
import { BASEBALL_LEAGUES } from "../src/specs/baseball.js";
import { BASKETBALL_LEAGUES } from "../src/specs/basketball.js";
import { CURLING_LEAGUES } from "../src/specs/curling.js";
import { FLAG_FOOTBALL_LEAGUES } from "../src/specs/flag_football.js";
import { FOOTBALL_LEAGUES } from "../src/specs/football.js";
import { HOCKEY_LEAGUES } from "../src/specs/hockey.js";
import { LACROSSE_LEAGUES } from "../src/specs/lacrosse.js";
import { SOCCER_LEAGUES } from "../src/specs/soccer.js";
import { SOFTBALL_LEAGUES } from "../src/specs/softball.js";
import { TENNIS_LEAGUES } from "../src/specs/tennis.js";
import { VOLLEYBALL_LEAGUES } from "../src/specs/volleyball.js";
import { tennisCourt } from "../src/tennis/court.js";
import { volleyballCourt } from "../src/volleyball/court.js";
type Build = (
  league: string,
  opts?: {
    arcResolution?: number;
    displayRange?: never;
    rotation?: number;
    xTrans?: number;
    yTrans?: number;
  },
) => Scene;
const SURFACES: [sport: string, leagues: readonly string[], build: Build][] = [
  ["basketball", BASKETBALL_LEAGUES, basketballCourt as Build],
  ["hockey", HOCKEY_LEAGUES, hockeyRink as Build],
  ["football", FOOTBALL_LEAGUES, footballField as Build],
  ["flag_football", FLAG_FOOTBALL_LEAGUES, flagFootballField as Build],
  ["soccer", SOCCER_LEAGUES, soccerPitch as Build],
  ["tennis", TENNIS_LEAGUES, tennisCourt as Build],
  ["baseball", BASEBALL_LEAGUES, baseballField as Build],
  ["curling", CURLING_LEAGUES, curlingSheet as Build],
  ["lacrosse", LACROSSE_LEAGUES, lacrosseField as Build],
  ["volleyball", VOLLEYBALL_LEAGUES, volleyballCourt as Build],
  ["softball", SOFTBALL_LEAGUES, softballField as Build],
];
/** toBeCloseTo(v, 9) ⇔ |Δ| < 5e-10; asserted once per layer (max over its points) to keep the suite fast. */
const TOL = 5e-10;
const csv = (p: URL) =>
  readFileSync(p, "utf8")
    .trim()
    .split("\n")
    .slice(1)
    .map((l) => l.split(","));
for (const [sport, leagues, build] of SURFACES)
  describe.each(leagues.filter((l) => l !== "custom"))(`${sport} %s`, (league) => {
    const dir = new URL(`../../../fixtures/sporty/${sport}/${league.replace(/ /g, "_")}/`, import.meta.url);
    const files = (prefix: string) =>
      readdirSync(dir)
        .filter((f) => f.startsWith(prefix))
        .sort();
    // A league in the vendored JSON without fixtures fails here until `pnpm oracle:sporty <sport>` is re-run.
    test("R fixtures exist", () => {
      expect(existsSync(dir), `missing ${dir.pathname}`).toBe(true);
    });
    test("every R polygon layer matches point-for-point", () => {
      const polys = build(league, { arcResolution: 1000 }).features.filter((f) => f.kind === "polygon");
      const layers = files("layer_");
      expect(layers.length, "a league with 0 R layers would pass the comparison vacuously").toBeGreaterThan(
        0,
      );
      expect(polys.length).toBe(layers.length);
      layers.forEach((file, k) => {
        const rows = csv(new URL(file, dir));
        const p = polys[k]!;
        expect(p.points.length, `${file} point count`).toBe(rows.length);
        let delta = 0;
        const fills: string[] = [];
        rows.forEach(([x, y, fill], i) => {
          const [px, py] = p.points[i]!;
          delta = Math.max(delta, Math.abs(px - Number(x)), Math.abs(py - Number(y)));
          if (fill && fill !== "NA" && p.fill.toLowerCase() !== fill.toLowerCase())
            fills.push(`${i}: ${p.fill} != ${fill}`);
        });
        expect(delta, `${file} max |Δ|`).toBeLessThan(TOL);
        expect(fills, `${file} fills`).toEqual([]);
      });
    }, 60_000);
    test("every R ggfittext layer matches box centre, label and angle", () => {
      const texts = build(league).features.filter((f) => f.kind === "text");
      const rows = files("text_").flatMap((file) => csv(new URL(file, dir)));
      expect(texts.length).toBe(rows.length);
      let delta = 0;
      const labels: string[] = [];
      rows.forEach(([x, y, label, angle], k) => {
        const t = texts[k]!;
        delta = Math.max(
          delta,
          Math.abs(t.x - Number(x)),
          Math.abs(t.y - Number(y)),
          Math.abs(t.rotation - Number(angle)),
        );
        if (t.text !== label) labels.push(`${k}: ${t.text} != ${label}`);
      });
      expect(delta, "max |Δ| over x, y, angle").toBeLessThan(TOL);
      expect(labels).toEqual([]);
    });
    test("display range bboxes match coord_fixed limits", () => {
      for (const file of files("bbox_").filter((f) => !f.includes("rot90"))) {
        const range = file.slice(5, -4).replace(/_/g, " ");
        const [x0, y0, x1, y1] = csv(new URL(file, dir))[0]!.map(Number);
        expect(build(league, { displayRange: range as never }).bbox).toEqual(
          [x0, y0, x1, y1].map((v) => expect.closeTo(v!, 9)),
        );
      }
      const [x0, y0, x1, y1] = csv(new URL("bbox_rot90_t10_-5.csv", dir))[0]!.map(Number);
      expect(build(league, { rotation: 90, xTrans: 10, yTrans: -5 }).bbox).toEqual(
        [x0, y0, x1, y1].map((v) => expect.closeTo(v!, 9)),
      );
    });
  });

// sportyR 2.4.0 #74 / #76: other units scale the whole plot once (anchors and limits included) and a translation moves
// every feature once (football's yard-number boxes too). The oracle writes units_<u>/ and trans_10_-5/ for one league
// per sport; each must match point for point, like the native fixtures.
const UNIT_LEAGUE: Readonly<Record<string, string>> = {
  basketball: "nba",
  hockey: "nhl",
  football: "ncaa",
  flag_football: "ifaf",
  soccer: "epl",
  baseball: "mlb",
  tennis: "atp",
  volleyball: "fivb",
  curling: "wcf",
  lacrosse: "ncaaw",
  softball: "ncaa",
};
for (const [sport, , build] of SURFACES) {
  const league = UNIT_LEAGUE[sport]!;
  const base = new URL(`../../../fixtures/sporty/${sport}/${league.replace(/ /g, "_")}/`, import.meta.url);
  const cases = readdirSync(base, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);
  test(`${sport} ${league}: the oracle wrote unit and translation cases`, () => {
    expect(cases).toContain("trans_10_-5");
    expect(cases.filter((c) => c.startsWith("units_")).length).toBeGreaterThan(0);
  });
  describe.each(cases)(`${sport} ${league} %s`, (c) => {
    const dir = new URL(`${c}/`, base);
    const opts = c.startsWith("units_")
      ? { units: c.slice("units_".length) as never }
      : { xTrans: 10, yTrans: -5 };
    const scene = build(league, { arcResolution: 1000, ...opts } as never);
    const files = (prefix: string) =>
      readdirSync(dir)
        .filter((f) => f.startsWith(prefix))
        .sort();
    test("polygons, labels and the full bbox match R", () => {
      const polys = scene.features.filter((f) => f.kind === "polygon");
      const layers = files("layer_");
      expect(layers.length).toBeGreaterThan(0);
      expect(polys.length).toBe(layers.length);
      layers.forEach((file, k) => {
        const rows = csv(new URL(file, dir));
        const p = polys[k]!;
        expect(p.points.length, `${file} point count`).toBe(rows.length);
        let delta = 0;
        rows.forEach(([x, y], i) => {
          const [px, py] = p.points[i]!;
          delta = Math.max(delta, Math.abs(px - Number(x)), Math.abs(py - Number(y)));
        });
        expect(delta, `${file} max |Δ|`).toBeLessThan(TOL);
      });
      const texts = scene.features.filter((f) => f.kind === "text");
      const rows = files("text_").flatMap((file) => csv(new URL(file, dir)));
      expect(texts.length).toBe(rows.length);
      let delta = 0;
      rows.forEach(([x, y, , angle], k) => {
        const t = texts[k]!;
        delta = Math.max(
          delta,
          Math.abs(t.x - Number(x)),
          Math.abs(t.y - Number(y)),
          Math.abs(t.rotation - Number(angle)),
        );
      });
      expect(delta, "label max |Δ| over x, y, angle").toBeLessThan(TOL);
      expect(texts.map((t) => t.text)).toEqual(rows.map((r) => r[2]));
      const [x0, y0, x1, y1] = csv(new URL("bbox_full.csv", dir))[0]!.map(Number);
      expect(scene.bbox).toEqual([x0, y0, x1, y1].map((v) => expect.closeTo(v!, 9)));
    });
  });
}
