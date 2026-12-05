import { loadLeague, resolveSync } from "@sportsdataverse/sdvplot";
import sdv from "sportsdataverse";

/**
 * The sportsdataverse-js calls that make the same requests as fixtures/sdvjs, returning parsed rows. Nothing here runs
 * in the docs or in CI.
 */
export async function capture() {
  const standings = await sdv.nba.espnNbaStandings({ season: 2025, parsed: true });
  const plays = await sdv.nba.espnNbaSummary({ event_id: 401585607, parsed: true, section: "plays" });
  const box = await sdv.nba.espnNbaSummary({ event_id: 401585607, parsed: true, section: "boxscore_player" });
  return { standings, plays, box };
}

/**
 * The join: sportsdataverse-js's `team_id` is ESPN's id as a decimal string, so read it as one. Every id has to
 * resolve, and to the team its abbreviation names, before a chart draws a logo from it.
 */
export async function checkTeamIds(rows: readonly Record<string, unknown>[]) {
  await loadLeague("nba");
  const ids = rows.map((r) => r.team_id);
  if (!ids.every((id): id is string => typeof id === "string" && /^\d+$/.test(id)))
    throw new Error("team_id is not a decimal string");
  const byId = resolveSync(ids, "nba", { idSystem: "espn" });
  const byAbbr = resolveSync(
    rows.map((r) => String(r.team_abbreviation)),
    "nba",
  );
  if (byId.some((t, i) => t === undefined || t !== byAbbr[i]))
    throw new Error("a team_id does not match its abbreviation");
  return byId;
}

/** The two chained, as a script would: the standings sportsdataverse-js returns go straight into the check. */
export async function standingsTeams() {
  const { standings } = await capture();
  return checkTeamIds(standings);
}
