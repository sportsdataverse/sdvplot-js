// Lacrosse, Australian football and volleyball in 2026, and the past seasons of the home-ground recipe
// (fixtures/examples/README.md). The rows are the committed files themselves, so there is nothing here to drift from them.
import homeGames from "../../fixtures/examples/afl_home_games_2026.json" with { type: "json" };
import ladder from "../../fixtures/examples/afl_ladder_2026.json" with { type: "json" };
import homeGround from "../../fixtures/examples/home_ground_worth_2015_2026.json" with { type: "json" };
import nll from "../../fixtures/examples/nll_standings_2025_26.json" with { type: "json" };
import volleyball from "../../fixtures/examples/volleyball_best_records_2026.json" with { type: "json" };

/** One team of the National Lacrosse League's 2025-26 table, best record first. Every id here is an ESPN team id. */
export interface NllStanding {
  readonly team_id: string;
  readonly team: string;
  readonly wins: number;
  readonly losses: number;
  readonly goals_for: number;
  readonly goals_against: number;
}
/** One club of the AFL's 2026 ladder. */
export interface AflLadderPlace {
  readonly rank: number;
  readonly team_id: string;
  readonly team: string;
  /** Points scored for every 100 allowed: the ladder's tiebreak. */
  readonly percentage: number;
}
/** One of the 12 best Division I women's volleyball records going into the 2026 NCAA tournament. */
export interface VolleyballRecord {
  readonly team_id: string;
  readonly team: string;
  readonly wins: number;
  readonly losses: number;
  /** Wins by place; the three add up to `wins`. */
  readonly home: number;
  readonly away: number;
  readonly neutral: number;
}
/** One AFL club's 2026 home games on a ground of its own (three or more home games there that season). */
export interface AflHomeGames {
  readonly team_id: string;
  readonly team: string;
  /** Against a visitor that does not also call the ground home. */
  readonly own: number;
  /** Against one that does. */
  readonly shared: number;
}
/** What playing at home was worth in one league against one kind of visitor. */
export interface HomeGroundWorth {
  readonly league: string;
  readonly kind: string;
  readonly games: number;
  /** Points added to the home side's margin, with the strength of both clubs taken out. */
  readonly points: number;
  /** Two standard errors. */
  readonly give_or_take: number;
}
export const NLL_STANDINGS_2026: readonly NllStanding[] = nll;
export const AFL_LADDER_2026: readonly AflLadderPlace[] = ladder;
export const VOLLEYBALL_BEST_RECORDS_2026: readonly VolleyballRecord[] = volleyball;
export const AFL_HOME_GAMES_2026: readonly AflHomeGames[] = homeGames;
export const HOME_GROUND_WORTH_2015_2026: readonly HomeGroundWorth[] = homeGround;
