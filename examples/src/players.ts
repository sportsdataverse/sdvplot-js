// Golf, tennis, UFC and NASCAR in 2026, and the past seasons of the golf recipe (fixtures/examples/README.md). The rows
// are the committed files themselves, so there is nothing here to drift from them.
import atp from "../../fixtures/examples/atp_top_ten_2026.json" with { type: "json" };
import golfLeadHeld from "../../fixtures/examples/golf_lead_held_2015_2025.json" with { type: "json" };
import golfLeaders from "../../fixtures/examples/golf_leaders_2026.json" with { type: "json" };
import golfWinners from "../../fixtures/examples/golf_winners_2026.json" with { type: "json" };
import cup from "../../fixtures/examples/nascar_cup_top_ten_2026.json" with { type: "json" };
import ufc from "../../fixtures/examples/ufc_335_main_card.json" with { type: "json" };

/** The winner of one PGA Tour event of 2026. Every id in this file is an ESPN athlete id. */
export interface GolfWinner {
  readonly event: string;
  readonly player_id: string;
  readonly player: string;
}
/** A golfer who led a 2026 PGA Tour event alone with one round to play. */
export interface GolfLeader extends GolfWinner {
  /** Shots ahead of second place after three rounds. */
  readonly lead: number;
  /** Won the event, in a playoff if it came to one. */
  readonly won: boolean;
  /** ESPN had a photo of the player when the rows were taken. */
  readonly photo: boolean;
}
/** How often a lead of one size held up on the PGA Tour, 2015 to 2025. */
export interface GolfLeadHeld {
  /** Shots ahead after three rounds; 5 is five or more. */
  readonly shots: number;
  readonly leaders: number;
  readonly won: number;
}
/** One player of the ATP rankings' top ten, dated 2026-12-17, in order. */
export interface AtpPlayer {
  readonly player_id: string;
  readonly player: string;
  readonly points: number;
  /** The address of the flag ESPN shows for the player. */
  readonly flag: string;
  readonly photo: boolean;
}
/** One bout of UFC 335's main card (2026-12-12), the main event first. */
export interface UfcBout {
  readonly weight: string;
  readonly winner_id: string;
  readonly winner: string;
  readonly loser_id: string;
  readonly loser: string;
  /** ESPN's word: `Kotko` is a knockout or technical knockout. */
  readonly result: string;
  readonly round: number;
  readonly time: string;
}
/** One driver's 2026 NASCAR Cup Series season. */
export interface CupDriver {
  readonly driver_id: string;
  readonly driver: string;
  readonly rank: number;
  readonly wins: number;
  /** Top-five finishes, wins included. */
  readonly top5: number;
  /** Top-ten finishes, top-fives included. */
  readonly top10: number;
}
export const GOLF_WINNERS_2026: readonly GolfWinner[] = golfWinners;
export const GOLF_LEADERS_2026: readonly GolfLeader[] = golfLeaders;
export const GOLF_LEAD_HELD_2015_2025: readonly GolfLeadHeld[] = golfLeadHeld;
export const ATP_TOP_TEN_2026: readonly AtpPlayer[] = atp;
export const UFC_335_MAIN_CARD: readonly UfcBout[] = ufc;
export const NASCAR_CUP_TOP_TEN_2026: readonly CupDriver[] = cup;
