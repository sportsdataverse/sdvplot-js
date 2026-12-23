# Write the 2026 lacrosse, Australian football and volleyball rows to fixtures/examples, from sdvplotR's article fixture
# (vignettes/fixtures/new-team-sports-viz/espn.rds; its README there says how it was captured). Only small summaries:
# the NLL and AFL tables, the 12 best volleyball records, and each AFL club's home games counted, not the games.
#
#   Rscript tools/sample-data/new_team_sports.R [path/to/sdvplotR]     (default ../sdvplotR; needs jsonlite, dplyr)
suppressPackageStartupMessages(library(dplyr))
args <- commandArgs(trailingOnly = TRUE)
root <- file.path(if (length(args)) args[[1]] else "../sdvplotR", "vignettes", "fixtures")

write_rows <- function(x, file) {
  x <- as.data.frame(lapply(x, as.vector))
  rows <- vapply(seq_len(nrow(x)), function(i) {
    enc2utf8(as.character(jsonlite::toJSON(as.list(x[i, , drop = FALSE]), auto_unbox = TRUE, digits = NA, na = "null")))
  }, "")
  con <- file(file.path("fixtures", "examples", file), "wb")
  on.exit(close(con))
  writeLines(enc2utf8(paste0("[\n", paste0("  ", rows, collapse = ",\n"), "\n]")), con, useBytes = TRUE)
}

espn <- readRDS(file.path(root, "new-team-sports-viz", "espn.rds"))
espn$nll |>
  arrange(desc(winPercent), desc(pointDifferential)) |>
  select(team_id, team, wins, losses, goals_for = pointsFor, goals_against = pointsAgainst) |>
  write_rows("nll_standings_2025_26.json")
espn$ladder |>
  arrange(rank) |>
  transmute(rank, team_id, team, percentage = round(percentage, 1)) |>
  write_rows("afl_ladder_2026.json")
espn$volleyball |>
  arrange(desc(wins / (wins + losses)), desc(wins)) |>
  head(12) |>
  select(team_id, team, wins, losses, home = homeWins, away = roadWins, neutral = neutralWins) |>
  write_rows("volleyball_best_records_2026.json")

# a ground is a club's own if it hosted three or more games there that season; games at any other ground are left out
own <- count(espn$afl_games, ground, club = home) |> filter(n >= 3)
espn$afl_games |>
  semi_join(own, by = c("ground", home = "club")) |>
  left_join(transmute(own, ground, club, shared = TRUE), by = c("ground", away = "club")) |>
  group_by(team = home) |>
  summarise(own = sum(is.na(shared)), shared = sum(!is.na(shared))) |>
  inner_join(select(espn$ladder, team, team_id), by = "team") |>
  arrange(desc(own), team) |>
  select(team_id, team, own, shared) |>
  write_rows("afl_home_games_2026.json")
