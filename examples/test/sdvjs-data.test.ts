// The rows the "Data from sportsdataverse-js" guide draws (examples/src/data.ts, SDVJS_*) are what sportsdataverse-js's
// ESPN parsers return for the committed responses in fixtures/sdvjs, and sdvplot reads their ids as ESPN's.
import { readFileSync } from "node:fs";
import { loadLeague, resolveSync } from "@sportsdataverse/sdvplot";
import { parseEndpoint } from "sportsdataverse/parsers";
import { describe, expect, it } from "vitest";
import { provenance, rawText } from "../../notebooks/scripts/sdvjs.js";
import {
  STANDINGS,
  SUMMARY,
  boxRows,
  locatedPlays,
  parsed,
  shotRows,
  standingsRows,
} from "../scripts/sdvjs-rows.js";
import { checkTeamIds } from "../snippets/sdvjs/capture-and-join.js";
import { abs } from "../sources.js";
import { SDVJS_NBA_BOX_401585607, SDVJS_NBA_SHOTS_401585607, SDVJS_NBA_STANDINGS_2025 } from "../src/data.js";
import { EXAMPLES } from "../src/registry.gen.js";

await loadLeague("nba");

describe("sportsdataverse-js rows in examples/src/data.ts", () => {
  it("SDVJS_NBA_STANDINGS_2025 is the parser's standings, one row per team", async () => {
    const standings = await parsed(STANDINGS, "standings");
    // the parser's ids pass through unchanged: strings, not numbers cast to strings
    for (const r of standings) expect(typeof r.team_id, `team_id ${String(r.team_id)}`).toBe("string");
    expect(SDVJS_NBA_STANDINGS_2025).toEqual(await standingsRows());
    expect(SDVJS_NBA_STANDINGS_2025).toHaveLength(30);
    expect(SDVJS_NBA_STANDINGS_2025.map((s) => s.team_id)).toEqual(standings.map((r) => r.team_id));
  });

  it("every team_id is a decimal string that sdvplot reads as the team its abbreviation names", async () => {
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
    // the guide's snippet, on the parser's own rows: it accepts them and agrees
    expect(await checkTeamIds(await parsed(STANDINGS, "standings"))).toEqual(byId);
    await expect(checkTeamIds([{ team_id: 5, team_abbreviation: "CLE" }])).rejects.toThrow("decimal string");
    await expect(checkTeamIds([{ team_id: "5", team_abbreviation: "BOS" }])).rejects.toThrow(
      "does not match",
    );
  });

  it("SDVJS_NBA_BOX_401585607 is the 26 players who played, and their points are the final score", async () => {
    const box = (await parsed(SUMMARY, "summary", "boxscore_player")).filter((r) => !r.did_not_play);
    for (const r of box) {
      expect(typeof r.team_id).toBe("string");
      expect(typeof r.athlete_id).toBe("string");
    }
    expect(SDVJS_NBA_BOX_401585607).toHaveLength(26);
    expect(SDVJS_NBA_BOX_401585607).toEqual(await boxRows());
    expect(SDVJS_NBA_BOX_401585607.map((r) => r.athlete_id).sort()).toEqual(
      box.map((r) => r.athlete_id as string).sort(),
    );
    const total = (id: string): number =>
      SDVJS_NBA_BOX_401585607.filter((r) => r.team_id === id).reduce((a, r) => a + r.points, 0);
    expect([total("19"), total("28")]).toEqual([111, 96]); // Orlando, Toronto
  });

  it("SDVJS_NBA_SHOTS_401585607 is the located field-goal attempts of the plays section", async () => {
    const fg = await locatedPlays();
    for (const p of fg) expect(typeof p.team_id).toBe("string");
    expect(SDVJS_NBA_SHOTS_401585607).toHaveLength(169);
    expect(SDVJS_NBA_SHOTS_401585607).toEqual(await shotRows());
    // the guide's check of the half-court mapping: threes start at 23 ft, twos end by 22
    const dist = (value: number): number[] =>
      SDVJS_NBA_SHOTS_401585607.filter((s) => s.shot_value === value).map(
        (s) => Math.hypot(s.x_legacy, s.y_legacy) / 10,
      );
    // in this game the shortest three is 23.00 ft; the NBA corner three is 22 ft, so that is the rule asserted
    expect(Math.min(...dist(3))).toBeGreaterThanOrEqual(22);
    expect(Math.max(...dist(2))).toBeLessThanOrEqual(22);
    expect(new Set(SDVJS_NBA_SHOTS_401585607.map((s) => s.team_id))).toEqual(new Set(["19", "28"]));
  });

  it("the derived distance agrees with the foot count in the play text, where the text has one", async () => {
    const fg = await locatedPlays();
    const errors: number[] = [];
    fg.forEach((p, i) => {
      const m = /(\d+)-foot/.exec(String(p.text));
      if (m)
        errors.push(
          Math.abs(Math.hypot(Number(p.coordinate_x) - 25, Number(p.coordinate_y) - 1) - Number(m[1])),
        );
      // the stored (rounded) distance is the same measure
      expect(SDVJS_NBA_SHOTS_401585607[i]?.shot_distance).toBe(
        Math.round(Math.hypot(Number(p.coordinate_x) - 25, Number(p.coordinate_y) - 1)),
      );
    });
    expect(errors).toHaveLength(119); // the guide says 119
    expect(errors.reduce((a, b) => a + b, 0) / errors.length).toBeLessThan(0.5); // about 0.32 ft
    // max observed 1.087 ft; a hoop at y = 0.5 instead of 1 gives 1.135 and fails. This fixes the hoop offset to about +-0.5 ft
    // but cannot detect a mirrored x axis: a distance is the same under a left-right reflection.
    expect(Math.max(...errors)).toBeLessThan(1.1);
  });

  it("the derived x_legacy has stats.nba.com's LOC_X sign: negative is the shooter's left (game 0022300979)", async () => {
    // stats.nba.com's own shot chart of the same game (fixtures/examples/README.md), matched by period and game clock
    const nba = JSON.parse(
      readFileSync(abs("fixtures/examples/nba_shotchartdetail_0022300979_side.json"), "utf8"),
    ) as { resultSets: { headers: string[]; rowSet: [number, number, number, number][] }[] };
    const [chart] = nba.resultSets;
    expect(chart?.headers).toEqual(["PERIOD", "MINUTES_REMAINING", "SECONDS_REMAINING", "LOC_X"]);
    const byClock = new Map<string, number[]>();
    for (const [period, m, sec, x] of chart?.rowSet ?? []) {
      const key = `${period} ${m}:${sec}`;
      byClock.set(key, [...(byClock.get(key) ?? []), x]);
    }
    const counts = { agree: 0, disagree: 0, centre: 0, unmatched: 0 };
    (await locatedPlays()).forEach((p, i) => {
      const clock = String(p.clock_display_value); // "11:42", or seconds alone ("45.3") in a period's last minute
      const [m = 0, sec = 0] = clock.includes(":") ? clock.split(":").map(Number) : [0, Number(clock)];
      const match = byClock.get(`${String(p.period_number)} ${m}:${Math.floor(sec)}`);
      const espn = SDVJS_NBA_SHOTS_401585607[i]?.x_legacy;
      if (match?.length !== 1 || espn === undefined)
        counts.unmatched += 1; // none, or two shots in one second
      else if (Math.abs(espn) < 30 || Math.abs(match[0] ?? 0) < 30)
        counts.centre += 1; // within 3 ft of centre
      else if (Math.sign(espn) === Math.sign(match[0] ?? 0)) counts.agree += 1;
      else counts.disagree += 1;
    });
    expect(counts).toEqual({ agree: 94, disagree: 0, centre: 71, unmatched: 4 });
  });

  it("the vendored parser and npm sportsdataverse 4.0.0 give the same rows for every parse the notebooks rely on", async () => {
    const snaps = provenance().snapshots;
    let n = 0;
    for (const s of snaps) {
      const raw: unknown = JSON.parse(rawText(s));
      for (const p of s.parsed) {
        const npm = parseEndpoint("espn", p.endpoint, raw, p.section);
        const vendored = await parsed(s.name, p.endpoint, p.section);
        const label = `${s.name} ${p.endpoint} ${p.section ?? ""}`;
        expect(Array.isArray(npm) && npm.length > 0, label).toBe(true);
        expect(npm, label).toStrictEqual(vendored);
        expect(JSON.stringify(npm), label).toBe(JSON.stringify(vendored));
        n++;
      }
    }
    expect(n).toBe(9); // scoreboard, NFL header/winprobability/drive_plays, NBA header/plays/boxscore_player, standings, gamelog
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
