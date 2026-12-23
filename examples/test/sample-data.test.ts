import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { abs } from "../sources.js";
import {
  ACB_STANDINGS_2026,
  AFC_WEEKS_2024,
  AFL_HOME_GAMES_2026,
  AFL_LADDER_2026,
  ATP_TOP_TEN_2026,
  BKN_SHOTS_2026,
  BLEAGUE_STANDINGS_2026,
  CFL_NFL_LEADS_2015_2025,
  CFL_STANDINGS_2021_2022,
  CHL_TEAMS_2026,
  EUROLEAGUE_FIRST_HALF_2017_2026,
  EUROLEAGUE_STANDINGS_2026,
  F1_CIRCUITS_2014_2026,
  F1_CONSTRUCTORS_2026,
  F1_DRIVERS_2026,
  F1_GRID_WINS_2014_2025,
  F1_WINNERS_2026,
  GOLF_LEADERS_2026,
  GOLF_LEAD_HELD_2015_2025,
  GOLF_WINNERS_2026,
  HOME_GROUND_WORTH_2015_2026,
  JUNIOR_LAST_NIGHT_2022_2026,
  KC_PHI_GAMES_2024,
  MAGNUS_STANDINGS_2026,
  NASCAR_CUP_TOP_TEN_2026,
  NBA_LEAGUE_2026,
  NBA_LEAGUE_SQUARE_2026,
  NBA_SHOTS,
  NBA_STANDINGS,
  NFL_AIRPORTS,
  NFL_LEAD_CURVE_2015_2025,
  NFL_STADIUMS_2024,
  NFL_TEAM_EPA_2024,
  NHL_SHOTS,
  NHL_STANDINGS,
  NLL_STANDINGS_2026,
  PWHL_GOALS,
  SHL_HALFWAY_2019_2025,
  STANDINGS,
  STATCAST_PITCHES_2024_06_15,
  SUPER_BOWL_LIX_DRIVES,
  SUPER_BOWL_LIX_KC_PASSER,
  SUPER_BOWL_LIX_KC_TARGETS,
  SUPER_BOWL_LIX_TDS,
  SUPER_BOWL_LIX_WP,
  UFC_335_MAIN_CARD,
  VOLLEYBALL_BEST_RECORDS_2026,
  WC2018_FINAL_FRANCE_PASSES,
  WC2018_FINAL_FRANCE_RECIPIENTS,
  nflPlays2024,
  shlGames2026,
} from "../src/data.js";
import { EXAMPLES } from "../src/registry.gen.js";

/** A committed fixture CSV (no quoted fields) as rows of strings. */
function csv(file: string): Record<string, string>[] {
  const [head = "", ...lines] = readFileSync(abs(file), "utf8").trim().split("\n");
  const cols = head.split(",");
  return lines.map((l) => Object.fromEntries(l.split(",").map((v, i) => [cols[i], v])));
}

/** A committed fixture JSON (a trimmed capture). */
// biome-ignore lint/suspicious/noExplicitAny: captures are untyped JSON
const capture = (file: string): any => JSON.parse(readFileSync(abs(`fixtures/examples/${file}`), "utf8"));

/** Solve `a x = b` by Gaussian elimination with partial pivoting (a is square and non-singular). */
function solve(a: number[][], b: number[]): number[] {
  const n = b.length;
  const m = a.map((row, i) => [...row, b[i] ?? 0]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(m[r]![c]!) > Math.abs(m[p]![c]!)) p = r;
    [m[c], m[p]] = [m[p]!, m[c]!];
    for (let r = c + 1; r < n; r++) {
      const f = m[r]![c]! / m[c]![c]!;
      for (let k = c; k <= n; k++) m[r]![k]! -= f * m[c]![k]!;
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = m[r]![n]!;
    for (let k = r + 1; k < n; k++) s -= m[r]![k]! * x[k]!;
    x[r] = s / m[r]![r]!;
  }
  return x;
}

/**
 * Simple Rating System: the ratings r that best fit r[home] - r[away] = home margin over every game (least squares),
 * with the ratings summing to zero. Normal equations plus the constraint row: (AᵀA + 11ᵀ) r = Aᵀb.
 */
function srs(games: readonly { home: string; away: string; margin: number }[]): Map<string, number> {
  const teams = [...new Set(games.flatMap((g) => [g.home, g.away]))].sort();
  const at = new Map(teams.map((t, i) => [t, i]));
  const n = teams.length;
  const a = teams.map(() => new Array<number>(n).fill(1));
  const b = new Array<number>(n).fill(0);
  for (const g of games) {
    const h = at.get(g.home)!;
    const w = at.get(g.away)!;
    a[h]![h]! += 1;
    a[w]![w]! += 1;
    a[h]![w]! -= 1;
    a[w]![h]! -= 1;
    b[h]! += g.margin;
    b[w]! -= g.margin;
  }
  const r = solve(a, b);
  return new Map(teams.map((t, i) => [t, r[i]!]));
}

/** Every STANDINGS column that comes from data, derived from the committed nflverse fixtures (tools/sample-data). */
function derived() {
  const games = csv("fixtures/examples/nfl_games_2024_reg.csv").map((g) => ({
    week: Number(g.week),
    home: g.home_team!,
    away: g.away_team!,
    hs: Number(g.home_score),
    as: Number(g.away_score),
    hq: g.home_qb_id!,
    aq: g.away_qb_id!,
  }));
  const espn = new Map(csv("fixtures/examples/nfl_qb_espn_ids_2024.csv").map((p) => [p.gsis_id!, p]));
  const epa = new Map(csv("fixtures/examples/nfl_epa_2024_reg.csv").map((e) => [e.team!, e]));
  const ratings = srs(games.map((g) => ({ home: g.home, away: g.away, margin: g.hs - g.as })));
  const order = [...ratings.entries()].sort((x, y) => y[1] - x[1]).map(([t]) => t);
  return (team: string) => {
    const own = games
      .filter((g) => g.home === team || g.away === team)
      .sort((x, y) => x.week - y.week)
      .map((g) => (g.home === team ? { pf: g.hs, pa: g.as, qb: g.hq } : { pf: g.as, pa: g.hs, qb: g.aq }));
    const res = own.map((g) => (g.pf > g.pa ? "W" : g.pf < g.pa ? "L" : "T"));
    const starts = new Map<string, number>();
    for (const g of own) starts.set(g.qb, (starts.get(g.qb) ?? 0) + 1);
    const qb = espn.get([...starts.entries()].sort((x, y) => y[1] - x[1])[0]![0])!;
    const e = epa.get(team)!;
    const net = Number(e.off_epa) / Number(e.off_plays) - Number(e.def_epa) / Number(e.def_plays);
    return {
      wins: res.filter((r) => r === "W").length,
      losses: res.filter((r) => r === "L").length,
      ties: res.filter((r) => r === "T").length,
      pf: own.reduce((s, g) => s + g.pf, 0),
      pa: own.reduce((s, g) => s + g.pa, 0),
      net_epa: Math.round(net * 1000) / 1000,
      srs_rank: order.indexOf(team) + 1,
      qb: qb.display_name,
      qb_espn_id: qb.espn_id,
      result_last: res.at(-1),
    };
  };
}

test("SRS: the least-squares ratings reproduce each margin when every game fits exactly", () => {
  // A beats B by 3 and B beats C by 4 at home: A=+10/3, B=+1/3, C=-11/3 (sum 0) fits both exactly.
  const r = srs([
    { home: "A", away: "B", margin: 3 },
    { home: "B", away: "C", margin: 4 },
  ]);
  expect([...r.values()].map((v) => Math.round(v * 3))).toEqual([10, 1, -11]);
});

test("every STANDINGS value is the 2024 regular season's own (nflverse games, players and play-by-play)", () => {
  const of = derived();
  for (const s of STANDINGS) {
    const d = of(s.team);
    // New England's net EPA is blanked on purpose (the sample-data page says so), so tables show a missing value.
    if (s.team === "NE") {
      expect(s.net_epa).toBeNull();
      expect(d.net_epa).not.toBeNull();
    }
    expect({ ...s, ...(s.team === "NE" ? { net_epa: d.net_epa } : {}) }, s.team).toMatchObject(d);
  }
});

test("the NBA shots are the captured stats.nba.com rows, unchanged", () => {
  const body = JSON.parse(
    readFileSync(abs("fixtures/examples/nba_shotchartdetail_0022300061_q4.json"), "utf8"),
  );
  const set = body.resultSets[0] as { headers: string[]; rowSet: unknown[][] };
  const col = (r: unknown[], name: string) => r[set.headers.indexOf(name)];
  const abbr: Record<string, string> = { "Denver Nuggets": "DEN", "Los Angeles Lakers": "LAL" };
  expect(set.rowSet.map((r) => [col(r, "HTM"), col(r, "VTM")])).toEqual(set.rowSet.map(() => ["DEN", "LAL"]));
  expect(NBA_SHOTS).toEqual(
    set.rowSet.map((r) => ({
      game_event_id: col(r, "GAME_EVENT_ID"),
      player: col(r, "PLAYER_NAME"),
      team: abbr[String(col(r, "TEAM_NAME"))],
      shot_type: col(r, "SHOT_TYPE"),
      made: col(r, "SHOT_MADE_FLAG") === 1,
      x_legacy: col(r, "LOC_X"),
      y_legacy: col(r, "LOC_Y"),
    })),
  );
});

test("BKN_SHOTS_2026 and the 2026 league context are the committed fixtures/shots files, unchanged", () => {
  const read = (f: string) => JSON.parse(readFileSync(abs(`fixtures/shots/${f}`), "utf8"));
  const cols = read("nba-2026-bkn-2000-columns.json");
  expect(cols.source.sha256).toBe("5322edd790cd828cb5b6593bdcb1dd3ba50d0cc10680ee1ba4dc5dbaaa9f11cb");
  expect(BKN_SHOTS_2026).toEqual(
    (cols.x_legacy as number[]).map((x, i) => ({
      game_id: cols.game_id[i],
      x_legacy: x,
      y_legacy: cols.y_legacy[i],
      shot_distance: cols.shot_distance[i],
      shot_value: cols.shot_value[i],
      shot_result: cols.made[i] === 1 ? "Made" : "Missed",
    })),
  );
  // the counts fixtures/shots/README.md measured on blazing-the-nets' parquet
  const n = (f: (s: (typeof BKN_SHOTS_2026)[number]) => boolean) => BKN_SHOTS_2026.filter(f).length;
  expect([
    BKN_SHOTS_2026.length,
    n((s) => s.shot_result === "Made"),
    n((s) => s.shot_value === 3),
    n((s) => s.x_legacy === 0),
    new Set(BKN_SHOTS_2026.map((s) => s.game_id)).size,
  ]).toEqual([2000, 890, 968, 76, 24]);
  const league = read("nba-2026-league.json");
  expect(NBA_LEAGUE_2026.byFoot).toEqual(league.byFoot);
  expect(NBA_LEAGUE_2026.hex15.cells).toEqual(league.hex15.hexes);
  expect(NBA_LEAGUE_SQUARE_2026.cells).toEqual(read("nba-2026-league-square.json").square10.hexes);
  // every one of the 219,159 regular-season shots sits in one cell and one zone of each index
  for (const idx of [NBA_LEAGUE_2026.hex10, NBA_LEAGUE_2026.hex15, NBA_LEAGUE_SQUARE_2026]) {
    expect(idx.cells.reduce((a, c) => a + c.attempts, 0)).toBe(219_159);
    expect(Object.values(idx.zones).reduce((a, z) => a + z.attempts, 0)).toBe(219_159);
  }
});

test("no example types a shot by hand: every x_legacy/y_legacy pair in example code is a captured row", () => {
  const captured = new Set([...NBA_SHOTS, ...BKN_SHOTS_2026].map((s) => `${s.x_legacy},${s.y_legacy}`));
  const typed = EXAMPLES.flatMap((e) =>
    [...e.code.matchAll(/x_legacy:\s*(-?\d+(?:\.\d+)?),\s*y_legacy:\s*(-?\d+(?:\.\d+)?)/g)].map((m) => ({
      id: e.id,
      at: `${m[1]},${m[2]}`,
    })),
  );
  expect(typed.length).toBeGreaterThan(0); // the toSurfaceFrame API example types two
  expect(typed.filter((t) => !captured.has(t.at))).toEqual([]);
});

test("NBA_STANDINGS are the captured stats.nba.com Pacific Division rows, unchanged", () => {
  const body = capture("nba_leaguestandingsv3_2023_24_pacific.json");
  expect(body.parameters).toEqual({ LeagueID: "00", SeasonYear: "2023-24", SeasonType: "Regular Season" });
  const set = body.resultSets[0] as { headers: string[]; rowSet: unknown[][] };
  const col = (r: unknown[], name: string) => r[set.headers.indexOf(name)];
  expect(set.rowSet.map((r) => col(r, "Division"))).toEqual(set.rowSet.map(() => "Pacific"));
  expect(NBA_STANDINGS).toEqual(
    set.rowSet.map((r) => ({
      team_id: col(r, "TeamID"),
      city: col(r, "TeamCity"),
      team: col(r, "TeamName"),
      wins: col(r, "WINS"),
      losses: col(r, "LOSSES"),
      division_rank: col(r, "DivisionRank"),
    })),
  );
});

test("NHL_STANDINGS are the captured NHL api-web Atlantic Division rows, unchanged", () => {
  const rows = capture("nhl_standings_20252026_atlantic.json").standings as Record<string, unknown>[];
  for (const r of rows)
    expect(r, String(r.teamAbbrev)).toMatchObject({ divisionName: "Atlantic", seasonId: 20252026 });
  expect(NHL_STANDINGS).toEqual(
    rows.map((r) => ({
      team: (r.teamAbbrev as { default: string }).default,
      wins: r.wins,
      losses: r.losses,
      ot_losses: r.otLosses,
      points: r.points,
      division_rank: r.divisionSequence,
    })),
  );
});

test("NHL_SHOTS are the captured NHL api-web first-period shots, unchanged", () => {
  const body = capture("nhl_pbp_2023030417_p1_shots.json");
  const abbr = new Map(
    [body.homeTeam, body.awayTeam].map((t: { id: number; abbrev: string }) => [t.id, t.abbrev]),
  );
  expect([body.id, body.homeTeam.abbrev, body.awayTeam.abbrev]).toEqual([2023030417, "FLA", "EDM"]);
  expect(NHL_SHOTS).toEqual(
    body.plays.map(
      (p: {
        eventId: number;
        typeDescKey: string;
        timeInPeriod: string;
        details: Record<string, number>;
      }) => ({
        event_id: p.eventId,
        type: p.typeDescKey,
        time: p.timeInPeriod,
        team: abbr.get(p.details.eventOwnerTeamId!),
        x: p.details.xCoord,
        y: p.details.yCoord,
      }),
    ),
  );
  // what data.ts and the shot map say: that period Florida shot at the -x end, Edmonton at the +x end
  expect(NHL_SHOTS.every((s) => (s.team === "FLA" ? s.x < 0 : s.x > 0))).toBe(true);
});

test("SUPER_BOWL_LIX_TDS are the captured ESPN touchdown plays, unchanged", () => {
  const body = capture("espn_nfl_summary_401671889_offense_tds.json");
  const competitors = body.header.competitions[0].competitors as {
    homeAway: string;
    team: { id: string; abbreviation: string };
  }[];
  expect(competitors.map((c) => [c.homeAway, c.team.abbreviation])).toEqual([
    ["home", "PHI"],
    ["away", "KC"],
  ]);
  const abbr = new Map(competitors.map((c) => [c.team.id, c.team.abbreviation]));
  expect(SUPER_BOWL_LIX_TDS).toEqual(
    body.plays.map(
      (p: {
        id: string;
        period: { number: number };
        clock: { displayValue: string };
        type: { text: string };
        start: { team: { id: string }; yardLine: number };
      }) => ({
        play_id: p.id,
        period: p.period.number,
        clock: p.clock.displayValue,
        type: p.type.text,
        team: abbr.get(p.start.team.id),
        yardline: p.start.yardLine,
      }),
    ),
  );
});

test("SUPER_BOWL_LIX_DRIVES are the captured ESPN drives, unchanged; each start as ESPN words it", () => {
  const body = capture("espn_nfl_summary_401671889_drives.json") as {
    header: {
      id: string;
      competitions: { competitors: { homeAway: string; team: { abbreviation: string } }[] }[];
    };
    drives: {
      id: string;
      team: { abbreviation: string };
      start: { yardLine: number; text: string };
      displayResult: string;
    }[];
  };
  expect(body.header.id).toBe("401671889");
  const home = body.header.competitions[0]?.competitors.find((c) => c.homeAway === "home")?.team.abbreviation;
  expect(home).toBe("PHI");
  expect(SUPER_BOWL_LIX_DRIVES).toEqual(
    body.drives.map((d) => ({
      drive: d.id,
      team: d.team.abbreviation,
      yardline_100: d.team.abbreviation === home ? 100 - d.start.yardLine : d.start.yardLine,
      result: d.displayResult,
    })),
  );
  // ESPN's own words for each start ("KC 12", "PHI 30", "50"): in its own half 100 minus the line, else the line
  for (const [i, d] of SUPER_BOWL_LIX_DRIVES.entries()) {
    const text = body.drives[i]?.start.text ?? "";
    const [side = "", yd] = text.split(" ");
    const at = yd === undefined ? Number(side) : side === d.team ? 100 - Number(yd) : Number(yd);
    expect(d.yardline_100, `drive ${d.drive} starts at ${text}`).toBe(at);
  }
});

test("SUPER_BOWL_LIX_KC_TARGETS are the captured Chiefs receivers, unchanged; Mahomes threw every target", () => {
  const body = capture("espn_nfl_summary_401671889_kc_passing.json") as {
    team: { id: string; abbreviation: string };
    statistics: {
      name: string;
      keys: string[];
      athletes: { athlete: { id: string; displayName: string }; stats: string[] }[];
    }[];
  };
  expect(body.team).toEqual({ id: "12", abbreviation: "KC" });
  const [passing, receiving] = body.statistics;
  expect([passing?.name, receiving?.name]).toEqual(["passing", "receiving"]);
  const col = (k: string) => receiving?.keys.indexOf(k) ?? -1;
  expect(SUPER_BOWL_LIX_KC_TARGETS).toEqual(
    receiving?.athletes.map((a) => ({
      player: a.athlete.id,
      name: a.athlete.displayName,
      targets: Number(a.stats[col("receivingTargets")]),
      receptions: Number(a.stats[col("receptions")]),
      yards: Number(a.stats[col("receivingYards")]),
    })),
  );
  // one passer, 21 of 32: the 32 targets are all his
  expect(passing?.athletes.map((a) => [a.athlete.id, a.stats[0]])).toEqual([
    [SUPER_BOWL_LIX_KC_PASSER, "21/32"],
  ]);
  expect(SUPER_BOWL_LIX_KC_TARGETS.reduce((n, r) => n + r.targets, 0)).toBe(32);
});

test("SUPER_BOWL_LIX_WP is ESPN's captured win probability, each entry joined to the play it follows", () => {
  const body = capture("espn_nfl_summary_401671889_wp.json") as {
    winprobability: { playId: string; homeWinPercentage: number }[];
    plays: { id: string; period: { number: number }; clock: { displayValue: string } }[];
  };
  const plays = new Map(body.plays.map((p) => [p.id, p]));
  const seconds = (clock: string): number => {
    const [m = 0, s = 0] = clock.split(":").map(Number);
    return m * 60 + s;
  };
  const rows = body.winprobability.flatMap((w) => {
    const p = plays.get(w.playId); // the one pregame entry follows no play
    if (p === undefined) return [];
    const minute = (p.period.number - 1) * 15 + (900 - seconds(p.clock.displayValue)) / 60;
    return [{ minute: Math.round(minute * 100) / 100, home_wp: w.homeWinPercentage }];
  });
  expect(body.winprobability).toHaveLength(187);
  expect(SUPER_BOWL_LIX_WP).toEqual(rows); // 186
});

test("PWHL_GOALS are the captured HockeyTech goals, unchanged, on the 600 x 300 canvas", () => {
  type Name = { firstName: string; lastName: string };
  const events = capture("pwhl_pbp_42_shots.json") as {
    event: string;
    details: {
      game_goal_id?: string;
      team?: { abbreviation: string };
      period: { id: string };
      time: string;
      scoredBy?: Name;
      xLocation: number;
      yLocation: number;
    };
  }[];
  expect(PWHL_GOALS).toEqual(
    events
      .filter((e) => e.event === "goal")
      .map(({ details: d }) => ({
        goal_id: d.game_goal_id,
        team: d.team?.abbreviation,
        period: Number(d.period.id),
        time: d.time,
        scorer: `${d.scoredBy?.firstName} ${d.scoredBy?.lastName}`,
        x: d.xLocation,
        y: d.yLocation,
      })),
  );
  // the range sporty/frames/hockeytech quotes: shots reach both nets of the 600 x 300 canvas the hockeytech frame
  // maps
  const xs = events.map((e) => e.details.xLocation);
  const ys = events.map((e) => e.details.yLocation);
  expect([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]).toEqual([31, 573, 11, 292]);
});

test("NFL_TEAM_EPA_2024 is every row of the committed nflverse EPA table, unchanged", () => {
  expect(NFL_TEAM_EPA_2024).toEqual(
    csv("fixtures/examples/nfl_epa_2024_reg.csv").map((r) => ({
      team: r.team,
      off_plays: Number(r.off_plays),
      off_epa: Number(r.off_epa),
      def_plays: Number(r.def_plays),
      def_epa: Number(r.def_epa),
    })),
  );
  expect(NFL_TEAM_EPA_2024).toHaveLength(32);
});

test("KC_PHI_GAMES_2024 is every 2024 regular-season game with KC or PHI, unchanged", () => {
  const ours = (g: Record<string, string>) =>
    ["KC", "PHI"].some((t) => g.away_team === t || g.home_team === t);
  expect(KC_PHI_GAMES_2024).toEqual(
    csv("fixtures/examples/nfl_games_2024_reg.csv")
      .filter(ours)
      .map((g) => ({
        game_id: g.game_id,
        week: Number(g.week),
        away_team: g.away_team,
        away_score: Number(g.away_score),
        home_team: g.home_team,
        home_score: Number(g.home_score),
      })),
  );
  expect(KC_PHI_GAMES_2024).toHaveLength(34);
});

test("nflPlays2024() is the committed play-by-play: weeks 1 to 6, each play once, in exactly the games of those weeks", async () => {
  const plays = await nflPlays2024();
  expect(plays).toHaveLength(11_778);
  expect(new Set(plays.map((p) => p.play)).size).toBe(plays.length);
  // its games are every 2024 games.csv game of weeks 1 to 6 (92), and each play's two teams are its game's
  const games = csv("fixtures/examples/nfl_games_2024_reg.csv").filter((g) => Number(g.week) <= 6);
  expect(games).toHaveLength(92);
  expect([...new Set(plays.map((p) => p.game_id))].sort()).toEqual(games.map((g) => g.game_id).sort());
  const byId = new Map(games.map((g) => [g.game_id, g]));
  for (const p of plays) {
    const g = byId.get(p.game_id);
    expect([g?.away_team, g?.home_team].sort(), p.play).toEqual([p.posteam, p.defteam].sort());
    expect(p.week).toBe(Number(g?.week));
    expect(Number.isFinite(p.epa), p.play).toBe(true);
  }
});

test("NFL_STADIUMS_2024 is the stadium fixture, one home stadium per 2024 team, unchanged", () => {
  expect(NFL_STADIUMS_2024).toEqual(
    csv("fixtures/examples/nfl_stadiums_2024.csv").map((r) => ({
      team: r.team,
      stadium_id: r.stadium_id,
      stadium: r.stadium_name,
      lon: Number(r.lon),
      lat: Number(r.lat),
    })),
  );
  const games = csv("fixtures/examples/nfl_games_2024_reg.csv");
  expect(NFL_STADIUMS_2024.map((s) => s.team).sort()).toEqual(
    [...new Set(games.map((g) => g.home_team))].sort(),
  );
});

test("NFL_AIRPORTS is nfldata airports.csv, unchanged: one home airport per 2024 team", () => {
  expect(NFL_AIRPORTS).toEqual(
    csv("fixtures/examples/nfl_airports.csv").map((r) => ({
      team: r.team,
      airport: r.airport,
      lon: Number(r.longitude),
      lat: Number(r.latitude),
    })),
  );
  expect(NFL_AIRPORTS.map((a) => a.team)).toEqual(NFL_STADIUMS_2024.map((s) => s.team));
});

test("AFC_WEEKS_2024 is each STANDINGS team's weekly margin and points from the games, the bye a gap", () => {
  const games = csv("fixtures/examples/nfl_games_2024_reg.csv");
  const weeks = (team: string, of: (us: number, them: number) => number): (number | null)[] =>
    Array.from({ length: 18 }, (_, w) => {
      const g = games.find((x) => Number(x.week) === w + 1 && (x.home_team === team || x.away_team === team));
      if (!g) return null;
      const home = g.home_team === team;
      return of(Number(home ? g.home_score : g.away_score), Number(home ? g.away_score : g.home_score));
    });
  expect(AFC_WEEKS_2024).toEqual(
    STANDINGS.map((s) => ({
      team: s.team,
      margins: weeks(s.team, (us, them) => us - them),
      points: weeks(s.team, (us) => us),
    })),
  );
  for (const t of AFC_WEEKS_2024) expect(t.margins.filter((m) => m === null)).toHaveLength(1); // one bye each
});

test("WC2018_FINAL_FRANCE_PASSES are the captured SPADL rows, unchanged", () => {
  expect(WC2018_FINAL_FRANCE_PASSES).toEqual(
    csv("fixtures/examples/spadl_8658_france_h1_passes.csv").map((r) => ({
      action_id: Number(r.action_id),
      time_seconds: Number(r.time_seconds),
      player_id: Number(r.player_id),
      start_x: Number(r.start_x),
      start_y: Number(r.start_y),
      end_x: Number(r.end_x),
      end_y: Number(r.end_y),
    })),
  );
  expect(WC2018_FINAL_FRANCE_PASSES).toHaveLength(75);
});

test("WC2018_FINAL_FRANCE_RECIPIENTS are the captured StatsBomb passers and receivers, one per SPADL pass", () => {
  expect(WC2018_FINAL_FRANCE_RECIPIENTS).toEqual(
    csv("fixtures/examples/statsbomb_8658_france_h1_pass_recipients.csv").map((r) => ({
      action_id: Number(r.action_id),
      player_id: Number(r.player_id),
      player_name: r.player_name,
      recipient_id: Number(r.recipient_id),
      recipient_name: r.recipient_name,
    })),
  );
  // the same passes, in the same order, by the same passers as the SPADL rows
  expect(WC2018_FINAL_FRANCE_RECIPIENTS.map((r) => [r.action_id, r.player_id])).toEqual(
    WC2018_FINAL_FRANCE_PASSES.map((p) => [p.action_id, p.player_id]),
  );
});

/** Baseball Savant's CSV (quoted fields, commas inside them, a BOM) as rows of strings. */
function savant(file: string): Record<string, string>[] {
  const text = readFileSync(abs(file), "utf8").replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i] as string;
    if (quoted) {
      if (c !== '"') field += c;
      else if (text[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (c !== "\r") field += c;
  }
  const [head = [], ...body] = rows;
  return body.map((r) => Object.fromEntries(r.map((v, i) => [head[i], v])));
}

test("STATCAST_PITCHES_2024_06_15 are the captured Savant pitches, every value as served", () => {
  const rows = savant("fixtures/examples/mlb_statcast_search_2024-06-15_head.csv");
  expect(rows).toHaveLength(46);
  const keys = Object.keys(STATCAST_PITCHES_2024_06_15[0] ?? {});
  const TEXT = new Set([
    "game_date",
    "home_team",
    "away_team",
    "inning_topbot",
    "player_name",
    "pitch_type",
    "pitch_name",
    "description",
  ]);
  expect(STATCAST_PITCHES_2024_06_15).toEqual(
    rows.map((r) =>
      Object.fromEntries(
        keys.map((k) => {
          const v = r[k] as string;
          return [k, TEXT.has(k) ? v : Number(v)];
        }),
      ),
    ),
  );
  expect(STATCAST_PITCHES_2024_06_15.filter((p) => p.player_name === "Suárez, Eugenio")).toHaveLength(6);
});

test("the 2025-26 tables of the EuroLeague, ACB, B.League and Ligue Magnus are whole and add up", () => {
  const sum = <T>(rows: readonly T[], f: (r: T) => number) => rows.reduce((t, r) => t + f(r), 0);
  // Every game has one winner and one loser, and one side's points (or goals) are the other's.
  const leagues: [string, number, number, { won: number; lost: number; margin: number }[]][] = [
    [
      "euroleague",
      20,
      38,
      EUROLEAGUE_STANDINGS_2026.map((r) => ({
        won: r.games_won,
        lost: r.games_lost,
        margin: r.points_for - r.points_against,
      })),
    ],
    [
      "acb",
      18,
      34,
      ACB_STANDINGS_2026.map((r) => ({
        won: r.wins,
        lost: r.losses,
        margin: r.points_for - r.points_against,
      })),
    ],
    [
      "bleague",
      26,
      60,
      BLEAGUE_STANDINGS_2026.map((r) => ({ won: r.wins, lost: r.losses, margin: r.point_diff })),
    ],
    [
      "magnus",
      12,
      44,
      MAGNUS_STANDINGS_2026.map((r) => ({
        won: r.wins + r.ot_wins,
        lost: r.losses + r.ot_losses,
        margin: r.goals_for - r.goals_against,
      })),
    ],
  ];
  for (const [league, teams, games, rows] of leagues) {
    expect(rows, league).toHaveLength(teams);
    for (const r of rows) expect(r.won + r.lost, league).toBe(games);
    expect(
      sum(rows, (r) => r.won - r.lost),
      league,
    ).toBe(0);
    expect(
      sum(rows, (r) => r.margin),
      league,
    ).toBe(0);
  }
  for (const r of EUROLEAGUE_STANDINGS_2026)
    expect(Number(r.points_difference), r.club_code).toBe(r.points_for - r.points_against);
});

test("shlGames2026 is a whole regular season: 14 teams, 52 games each, no ties", async () => {
  const games = await shlGames2026();
  expect(games).toHaveLength(364);
  const played = new Map<string, number>();
  for (const g of games) {
    for (const t of [g.home, g.away]) played.set(t, (played.get(t) ?? 0) + 1);
    expect(g.home_score, `${g.date} ${g.home}-${g.away}`).not.toBe(g.away_score);
    // a game past regulation is always settled by one goal
    if (g.overtime || g.shootout) expect(Math.abs(g.home_score - g.away_score)).toBe(1);
  }
  expect(played.size).toBe(14);
  expect(new Set(played.values())).toEqual(new Set([52]));
});

test("the recipe summaries add up to the seasons they count", () => {
  expect(SHL_HALFWAY_2019_2025.map((r) => r.place)).toEqual(Array.from({ length: 14 }, (_, i) => i + 1));
  for (const r of SHL_HALFWAY_2019_2025) expect(r.teams).toBe(7);
  expect(SHL_HALFWAY_2019_2025.reduce((t, r) => t + r.top_six, 0)).toBe(6 * 7);
  // nine seasons of 16 to 20 clubs, without three clubs in 2021-22
  expect(EUROLEAGUE_FIRST_HALF_2017_2026.reduce((t, r) => t + r.clubs, 0)).toBe(155);
  // half of all games are won, whichever half of the season they are in
  for (const k of ["first_half", "margin_said", "second_half"] as const) {
    const won = EUROLEAGUE_FIRST_HALF_2017_2026.reduce((t, r) => t + r.clubs * r[k], 0) / 155;
    expect(Math.abs(won - 50), k).toBeLessThan(0.5);
  }
});

test("the 2026 golf, tennis, UFC and NASCAR rows agree with each other", () => {
  // a leader who won is that event's winner, and one who did not is not
  const winner = new Map(GOLF_WINNERS_2026.map((w) => [w.event, w.player_id]));
  expect(GOLF_LEADERS_2026).toHaveLength(35);
  for (const l of GOLF_LEADERS_2026) {
    expect(l.lead, l.event).toBeGreaterThan(0);
    expect(winner.get(l.event) === l.player_id, l.event).toBe(l.won);
  }
  expect(ATP_TOP_TEN_2026).toHaveLength(10);
  expect(ATP_TOP_TEN_2026.map((p) => p.points)).toEqual(
    ATP_TOP_TEN_2026.map((p) => p.points).sort((a, b) => b - a),
  );
  expect(UFC_335_MAIN_CARD).toHaveLength(5);
  for (const b of UFC_335_MAIN_CARD) expect(b.winner_id).not.toBe(b.loser_id);
  expect(NASCAR_CUP_TOP_TEN_2026.map((d) => d.rank)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  for (const d of NASCAR_CUP_TOP_TEN_2026) {
    expect(d.wins, d.driver).toBeLessThanOrEqual(d.top5);
    expect(d.top5, d.driver).toBeLessThanOrEqual(d.top10);
  }
});

test("the golf recipe's past seasons count 351 leaders", () => {
  expect(GOLF_LEAD_HELD_2015_2025.map((r) => r.shots)).toEqual([1, 2, 3, 4, 5]);
  expect(GOLF_LEAD_HELD_2015_2025.reduce((t, r) => t + r.leaders, 0)).toBe(351);
  for (const r of GOLF_LEAD_HELD_2015_2025) expect(r.won).toBeLessThan(r.leaders);
});

test("the 2026 lacrosse, AFL and volleyball rows agree with each other", () => {
  const sum = (xs: readonly number[]) => xs.reduce((t, x) => t + x, 0);
  // every NLL win is somebody's loss and every goal somebody's goal against
  expect(NLL_STANDINGS_2026).toHaveLength(14);
  expect(sum(NLL_STANDINGS_2026.map((t) => t.wins - t.losses))).toBe(0);
  expect(sum(NLL_STANDINGS_2026.map((t) => t.goals_for - t.goals_against))).toBe(0);
  for (const t of NLL_STANDINGS_2026) expect(t.wins + t.losses, t.team).toBe(18);
  expect(AFL_LADDER_2026.map((c) => c.rank)).toEqual(Array.from({ length: 18 }, (_, i) => i + 1));
  // the same 18 clubs, with at most 12 home games each
  expect(new Set(AFL_HOME_GAMES_2026.map((c) => c.team_id))).toEqual(
    new Set(AFL_LADDER_2026.map((c) => c.team_id)),
  );
  for (const c of AFL_HOME_GAMES_2026) expect(c.own + c.shared, c.team).toBeLessThanOrEqual(12);
  expect(VOLLEYBALL_BEST_RECORDS_2026).toHaveLength(12);
  for (const t of VOLLEYBALL_BEST_RECORDS_2026) expect(t.home + t.away + t.neutral, t.team).toBe(t.wins);
});

test("the home-ground recipe counts 1,488 AFL and 1,739 NRL games", () => {
  for (const [league, games] of [
    ["AFL", 1488],
    ["NRL", 1739],
  ] as const) {
    const rows = HOME_GROUND_WORTH_2015_2026.filter((r) => r.league === league);
    expect(rows.map((r) => r.kind)).toEqual(["ground is shared", "visitors are local", "visitors traveled"]);
    expect(rows.reduce((t, r) => t + r.games, 0)).toBe(games);
  }
});

test("the 2026 Formula 1 rows describe the same 23 races", () => {
  const sum = (xs: readonly number[]) => xs.reduce((t, x) => t + x, 0);
  const last = F1_CONSTRUCTORS_2026.filter((r) => r.round === 23);
  expect(last).toHaveLength(11);
  expect(sum(last.map((r) => r.total))).toBe(sum(F1_DRIVERS_2026.map((d) => d.points)));
  expect(F1_WINNERS_2026.map((w) => w.round)).toEqual(Array.from({ length: 23 }, (_, i) => i + 1));
  expect(F1_WINNERS_2026.filter((w) => w.grid === 1)).toHaveLength(15);
  expect(Math.max(...F1_WINNERS_2026.map((w) => w.grid))).toBe(19);
  for (const d of F1_DRIVERS_2026) {
    const won = F1_WINNERS_2026.filter((w) => w.driver === d.driver);
    expect(won, d.driver).toHaveLength(d.wins);
    expect(d.finished + d.not_classified, d.driver).toBeLessThanOrEqual(23);
  }
});

test("the Formula 1 recipe counts 251 races on 18 circuits", () => {
  // 252 races from 2014 to 2025, without Spa in 2021
  expect(F1_GRID_WINS_2014_2025.map((g) => g.grid)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
  expect(F1_GRID_WINS_2014_2025.reduce((t, g) => t + g.wins, 0)).toBe(251);
  for (const g of F1_GRID_WINS_2014_2025) expect(g.wins, String(g.grid)).toBeLessThanOrEqual(g.starts);
  expect(F1_CIRCUITS_2014_2026).toHaveLength(18);
  expect(F1_CIRCUITS_2014_2026.reduce((t, c) => t + c.races_after, 0)).toBeLessThanOrEqual(88);
  for (const c of F1_CIRCUITS_2014_2026) expect(Math.min(c.races_before, c.races_after)).toBeGreaterThan(2);
});

test("the CFL seasons add up and the leads match the page", () => {
  const sum = (xs: readonly number[]) => xs.reduce((t, x) => t + x, 0);
  for (const [season, games] of [
    [2021, 14],
    [2022, 18],
  ] as const) {
    const rows = CFL_STANDINGS_2021_2022.filter((r) => r.season === season);
    expect(rows).toHaveLength(9);
    expect(sum(rows.map((r) => r.points_for - r.points_against))).toBe(0);
    expect(sum(rows.map((r) => r.wins - r.losses))).toBe(0);
    for (const r of rows) expect(r.wins + r.losses + r.ties, r.team).toBe(games);
  }
  // level on 24 points in 2022, and BC won two of the three games between them
  const west = CFL_STANDINGS_2021_2022.filter((r) => r.season === 2022 && r.division === "West");
  expect(west.map((r) => r.team).slice(1, 3)).toEqual(["BC Lions", "Calgary Stampeders"]);
  for (const [league, games, held] of [
    ["CFL", 146, 112],
    ["NFL", 2724, 2270],
  ] as const) {
    const rows = CFL_NFL_LEADS_2015_2025.filter((r) => r.league === league);
    expect(sum(rows.map((r) => r.games))).toBe(games);
    expect(sum(rows.map((r) => r.held))).toBe(held);
  }
  // a bigger lead is always safer on the curve
  const curve = NFL_LEAD_CURVE_2015_2025.map((r) => r.share);
  expect(curve).toEqual([...curve].sort((a, b) => a - b));
});

test("the CHL rows add up and the junior recipe counts 34,988 games", () => {
  const count = (league: string) => CHL_TEAMS_2026.filter((t) => t.league === league).length;
  expect([count("ohl"), count("whl"), count("qmjhl")]).toEqual([20, 23, 18]);
  // the OHL and QMJHL play each other a few times, so goals cancel over the three leagues and not within each
  expect(CHL_TEAMS_2026.reduce((t, r) => t + r.goals_for - r.goals_against, 0)).toBe(0);
  expect(CHL_TEAMS_2026.reduce((t, r) => t + 2 * r.wins - r.games, 0)).toBe(0);
  expect(JUNIOR_LAST_NIGHT_2022_2026.reduce((t, r) => t + r.games, 0)).toBe(34_988);
});
