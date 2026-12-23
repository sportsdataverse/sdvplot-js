// Final 2025-26 regular-season tables of four leagues outside North America (fixtures/examples/README.md). The rows are
// the committed files themselves, so there is nothing here to drift from them.
import acb from "../../fixtures/examples/acb_standings_2025_26.json" with { type: "json" };
import bleague from "../../fixtures/examples/bleague_standings_2025_26.json" with { type: "json" };
import euroleagueFirstHalf from "../../fixtures/examples/euroleague_first_half_2017_2026.json" with {
  type: "json",
};
import euroleague from "../../fixtures/examples/euroleague_standings_2025_26.json" with { type: "json" };
import magnus from "../../fixtures/examples/magnus_standings_2025_26.json" with { type: "json" };
import shlHalfway from "../../fixtures/examples/shl_halfway_2019_2025.json" with { type: "json" };

/** One EuroLeague club's season. `club_code` is the index's `team_id`. */
export interface EuroleagueStanding {
  readonly position: number;
  readonly club_code: string;
  readonly club_name: string;
  readonly games_won: number;
  readonly games_lost: number;
  readonly points_for: number;
  readonly points_against: number;
  /** Text with its sign, as the feed sends it: `"+262"`. */
  readonly points_difference: string;
}
/** One Liga ACB club's season. `club_id` is the index's `team_id`. */
export interface AcbStanding {
  readonly position: number;
  readonly club_id: number;
  readonly team: string;
  readonly wins: number;
  readonly losses: number;
  readonly points_for: number;
  readonly points_against: number;
}
/** One B.League (B1) club's season. `team` is the league's own Japanese name. */
export interface BleagueStanding {
  readonly conference: string;
  readonly rank: number;
  readonly team_id: string;
  readonly team: string;
  readonly wins: number;
  readonly losses: number;
  readonly win_pct: number;
  /** Null for the conference leader. */
  readonly games_behind: number | null;
  readonly point_diff: number;
}
/** One Ligue Magnus team's season. */
export interface MagnusStanding {
  readonly rank: number;
  readonly team_id: number;
  /** In capitals, as the federation writes it. */
  readonly team: string;
  readonly games_played: number;
  readonly wins: number;
  readonly ot_wins: number;
  readonly ot_losses: number;
  readonly losses: number;
  readonly points: number;
  readonly goals_for: number;
  readonly goals_against: number;
}
/** One halfway place in the SHL table, over seven seasons. */
export interface ShlHalfwayPlace {
  /** Place after each team's 26th game of 52. */
  readonly place: number;
  /** Teams that held it, one a season. */
  readonly teams: number;
  /** How many of them finished in the top six. */
  readonly top_six: number;
}
/** How a group of EuroLeague club-seasons did before and after the halfway point. Percentages of games won. */
export interface EuroleagueFirstHalf {
  /** The first-half record beside the one the club's point margin predicts. */
  readonly record: string;
  /** Club-seasons in the group. */
  readonly clubs: number;
  readonly first_half: number;
  /** The first-half record a straight line through all 155 club-seasons gives a club with its margin. */
  readonly margin_said: number;
  readonly second_half: number;
}
export const EUROLEAGUE_STANDINGS_2026: readonly EuroleagueStanding[] = euroleague;
export const ACB_STANDINGS_2026: readonly AcbStanding[] = acb;
export const BLEAGUE_STANDINGS_2026: readonly BleagueStanding[] = bleague;
export const MAGNUS_STANDINGS_2026: readonly MagnusStanding[] = magnus;
export const SHL_HALFWAY_2019_2025: readonly ShlHalfwayPlace[] = shlHalfway;
export const EUROLEAGUE_FIRST_HALF_2017_2026: readonly EuroleagueFirstHalf[] = euroleagueFirstHalf;
