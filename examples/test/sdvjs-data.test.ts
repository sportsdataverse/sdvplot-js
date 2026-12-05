// The rows the "Data from sportsdataverse-js" guide draws (examples/src/data.ts, SDVJS_*) are what sportsdataverse-js's
// ESPN parsers return for the committed responses in fixtures/sdvjs, and sdvplot reads their ids as ESPN's.
import { loadLeague, resolveSync } from "@sportsdataverse/sdvplot";
import { describe, expect, it } from "vitest";
import { parser, provenance, rawText } from "../../notebooks/scripts/sdvjs.js";
import { SDVJS_NBA_BOX_401585607, SDVJS_NBA_SHOTS_401585607, SDVJS_NBA_STANDINGS_2025 } from "../src/data.js";
import { EXAMPLES } from "../src/registry.gen.js";

type Row = Record<string, unknown>;
const prov = provenance();
const parse = await parser();
const raw = (name: string): unknown => {
  const s = prov.snapshots.find((x) => x.name === name);
  if (!s) throw new Error(`no snapshot ${name}`);
  return JSON.parse(rawText(s));
};
const rows = (name: string, endpoint: string, section?: string): Row[] =>
  parse("espn", endpoint, raw(name), section) as Row[];
const summary = "summary_nba_401585607";
await loadLeague("nba");

describe("sportsdataverse-js rows in examples/src/data.ts", () => {
  const standings = rows("standings_nba_2025", "standings");

  it("SDVJS_NBA_STANDINGS_2025 is the parser's standings, one row per team", () => {
    expect(SDVJS_NBA_STANDINGS_2025).toEqual(
      standings.map((r) => ({
        team_id: String(r.team_id),
        abbreviation: r.team_abbreviation,
        conference: r.group_abbreviation,
        wins: r.wins,
        losses: r.losses,
        avg_points_for: r.avg_points_for,
        avg_points_against: r.avg_points_against,
      })),
    );
    expect(SDVJS_NBA_STANDINGS_2025).toHaveLength(30);
  });

  it("every team_id is a decimal string that sdvplot reads as the team its abbreviation names", () => {
    const ids = SDVJS_NBA_STANDINGS_2025.map((s) => s.team_id);
    for (const id of ids) expect(id).toMatch(/^\d+$/);
    const byId = resolveSync(ids, "nba", { idSystem: "espn" });
    const byAbbr = resolveSync(
      SDVJS_NBA_STANDINGS_2025.map((s) => s.abbreviation),
      "nba",
    );
    expect(byId.every((t) => t !== undefined)).toBe(true);
    expect(byId).toEqual(byAbbr);
    expect(new Set(byId).size).toBe(30);
    // the Cleveland row's "5" is ESPN's id for Cleveland, not another provider's 5
    expect(resolveSync("5", "nba", { idSystem: "espn" })).toBe(resolveSync("CLE", "nba"));
  });

  it("SDVJS_NBA_BOX_401585607 is the 26 players who played, and their points are the final score", () => {
    const box = rows(summary, "summary", "boxscore_player").filter((r) => !r.did_not_play);
    expect(SDVJS_NBA_BOX_401585607).toHaveLength(26);
    expect(SDVJS_NBA_BOX_401585607.map((r) => r.athlete_id).sort()).toEqual(
      box.map((r) => String(r.athlete_id)).sort(),
    );
    for (const r of SDVJS_NBA_BOX_401585607) {
      const src = box.find((b) => String(b.athlete_id) === r.athlete_id);
      expect(r).toEqual({
        team_id: String(src?.team_id),
        team: src?.team_abbreviation,
        athlete_id: String(src?.athlete_id),
        player: src?.athlete_display_name,
        starter: src?.starter === true,
        minutes: Number(src?.minutes),
        points: Number(src?.points),
        rebounds: Number(src?.rebounds),
        assists: Number(src?.assists),
      });
    }
    const total = (id: string): number =>
      SDVJS_NBA_BOX_401585607.filter((r) => r.team_id === id).reduce((a, r) => a + r.points, 0);
    expect([total("19"), total("28")]).toEqual([111, 96]); // Orlando, Toronto
  });

  it("SDVJS_NBA_SHOTS_401585607 is the located field-goal attempts of the plays section", () => {
    const fg = rows(summary, "summary", "plays").filter(
      (p) =>
        p.shooting_play &&
        Number(p.coordinate_x) > -100 &&
        Number(p.coordinate_y) > -100 &&
        !/free throw/i.test(String(p.type_text)),
    );
    expect(SDVJS_NBA_SHOTS_401585607).toHaveLength(169);
    expect(SDVJS_NBA_SHOTS_401585607).toEqual(
      fg.map((p) => {
        const x = (Number(p.coordinate_x) - 25) * 10;
        const y = (Number(p.coordinate_y) - 1) * 10;
        return {
          team_id: String(p.team_id),
          x_legacy: x,
          y_legacy: y,
          shot_distance: Math.round(Math.hypot(x, y) / 10),
          shot_value: p.points_attempted,
          shot_result: p.scoring_play ? "Made" : "Missed",
        };
      }),
    );
    // the guide's check of the half-court mapping: threes start at 23 ft, twos end by 22
    const dist = (value: number): number[] =>
      SDVJS_NBA_SHOTS_401585607.filter((s) => s.shot_value === value).map(
        (s) => Math.hypot(s.x_legacy, s.y_legacy) / 10,
      );
    expect(Math.min(...dist(3))).toBeGreaterThanOrEqual(23);
    expect(Math.max(...dist(2))).toBeLessThanOrEqual(22);
    expect(new Set(SDVJS_NBA_SHOTS_401585607.map((s) => s.team_id))).toEqual(new Set(["19", "28"]));
  });

  it("the guide's three examples are registered", () => {
    for (const id of [
      "sdvplot/sdvjs/standings-scatter",
      "sdvplot/sdvjs/game-zones",
      "sdvtables/sdvjs/box-score",
    ])
      expect(
        EXAMPLES.some((e) => e.id === id),
        id,
      ).toBe(true);
  });
});
