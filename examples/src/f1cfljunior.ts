// Formula 1 in 2026, the CFL's 2021 and 2022 seasons and junior hockey in 2025-26, with the results of the three
// recipes (fixtures/examples/README.md). The rows are the committed files themselves, so nothing here can drift.
import cflLeads from "../../fixtures/examples/cfl_nfl_leads_2015_2025.json" with { type: "json" };
import cfl from "../../fixtures/examples/cfl_standings_2021_2022.json" with { type: "json" };
import chl from "../../fixtures/examples/chl_teams_2025_26.json" with { type: "json" };
import circuits from "../../fixtures/examples/f1_circuits_2014_2026.json" with { type: "json" };
import constructors from "../../fixtures/examples/f1_constructors_2026.json" with { type: "json" };
import drivers from "../../fixtures/examples/f1_drivers_2026.json" with { type: "json" };
import gridWins from "../../fixtures/examples/f1_grid_wins_2014_2025.json" with { type: "json" };
import winners from "../../fixtures/examples/f1_winners_2026.json" with { type: "json" };
import lastNight from "../../fixtures/examples/junior_last_night_2022_2026.json" with { type: "json" };
import nflCurve from "../../fixtures/examples/nfl_lead_curve_2015_2025.json" with { type: "json" };

/** A Formula 1 constructor's running total after one round, Grands Prix only. Every F1 `team_id` is Jolpica's. */
export interface F1RunningTotal {
  readonly team_id: string;
  readonly round: number;
  readonly total: number;
}
/** One driver's 2026 Formula 1 season, Grands Prix only. */
export interface F1Driver {
  readonly driver: string;
  /** The team of the driver's last race. */
  readonly team_id: string;
  readonly points: number;
  readonly wins: number;
  readonly podiums: number;
  readonly first_on_grid: number;
  readonly not_classified: number;
  /** Races finished from a place on the grid: what the next two are averaged over. */
  readonly finished: number;
  readonly average_start: number;
  /** Average places gained from the grid to the finish; negative for places lost. */
  readonly places_gained: number;
}
/** How closely races at one circuit followed the grid: the rank correlation of start and finish, averaged. */
export interface F1Circuit {
  readonly circuit: string;
  /** 2014 to 2022. */
  readonly before: number;
  readonly races_before: number;
  /** 2023 to 2026. */
  readonly after: number;
  readonly races_after: number;
}
/** How often one place on the grid won, 2014 to 2025. */
export interface F1GridWins {
  readonly grid: number;
  readonly starts: number;
  readonly wins: number;
}
/** The winner of one 2026 Grand Prix and where they started. */
export interface F1Winner {
  readonly round: number;
  readonly driver: string;
  readonly team_id: string;
  readonly grid: number;
}
/** One CFL team's regular season. The ids are ESPN's. */
export interface CflSeason {
  readonly season: number;
  readonly division: string;
  readonly team_id: string;
  readonly team: string;
  readonly wins: number;
  readonly losses: number;
  readonly ties: number;
  readonly points_for: number;
  readonly points_against: number;
}
/** How often leads of one size after three quarters held, in one league. */
export interface LeadsHeld {
  readonly league: string;
  readonly size: string;
  readonly games: number;
  readonly held: number;
  readonly average_lead: number;
}
/** The NFL's chance of holding a lead of this many points after three quarters, from a fitted curve. */
export interface LeadChance {
  readonly lead: number;
  readonly share: number;
}
/** One OHL, WHL or QMJHL team's 2025-26 regular season. The ids are each league's own (HockeyTech). */
export interface ChlTeam {
  readonly league: string;
  readonly team_id: string;
  readonly team: string;
  readonly games: number;
  /** Overtime and shootout wins included. */
  readonly wins: number;
  readonly goals_for: number;
  readonly goals_against: number;
  /** Games the night after another one. */
  readonly second_nights: number;
}
/** How home teams did in 15 junior leagues, by who had played the night before. */
export interface LastNight {
  readonly who: string;
  readonly games: number;
  readonly home_win_pct: number;
  /** Goals the home team won by, on average. */
  readonly home_margin: number;
}
export const F1_CONSTRUCTORS_2026: readonly F1RunningTotal[] = constructors;
export const F1_DRIVERS_2026: readonly F1Driver[] = drivers;
export const F1_CIRCUITS_2014_2026: readonly F1Circuit[] = circuits;
export const F1_GRID_WINS_2014_2025: readonly F1GridWins[] = gridWins;
export const F1_WINNERS_2026: readonly F1Winner[] = winners;
export const CFL_STANDINGS_2021_2022: readonly CflSeason[] = cfl;
export const CFL_NFL_LEADS_2015_2025: readonly LeadsHeld[] = cflLeads;
export const NFL_LEAD_CURVE_2015_2025: readonly LeadChance[] = nflCurve;
export const CHL_TEAMS_2026: readonly ChlTeam[] = chl;
export const JUNIOR_LAST_NIGHT_2022_2026: readonly LastNight[] = lastNight;
