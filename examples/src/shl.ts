// Every game of the SHL's 2025-26 regular season (fixtures/examples/README.md). Its own module, loaded by
// `shlGames2026()` in data.ts: 60 KB of JSON reaches only the pages that show it.
import games from "../../fixtures/examples/shl_games_2025_26.json" with { type: "json" };

/** One SHL game, as shl.se's schedule has it. */
export interface ShlGame {
  /** Stockholm date, `YYYY-MM-DD`. */
  readonly date: string;
  /** The home team's shl.se code, the index's `team_id`. */
  readonly home: string;
  readonly away: string;
  readonly home_name: string;
  readonly away_name: string;
  readonly home_score: number;
  readonly away_score: number;
  /** Decided in overtime. */
  readonly overtime: boolean;
  /** Decided in a shootout. */
  readonly shootout: boolean;
}
export const SHL_GAMES_2026: readonly ShlGame[] = games;
