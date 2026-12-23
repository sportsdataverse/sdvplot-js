# Write the Formula 1, CFL and junior hockey rows to fixtures/examples, from sdvplotR's article fixtures
# (vignettes/fixtures/{formula-1-viz/jolpica,cfl-viz/espn,junior-hockey-viz/hockeytech}.rds; the README there says how
# each was captured). Only summaries: tables, points by round and the recipes' results, not the races and games.
#
#   Rscript tools/sample-data/racing_cfl_junior.R [path/to/sdvplotR]     (default ../sdvplotR; needs jsonlite, dplyr)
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

# ---- Formula 1: every Grand Prix since 2014 (sprints are a separate feed) ----
results <- readRDS(file.path(root, "formula-1-viz", "jolpica.rds"))$results
now <- filter(results, season == 2026) |> arrange(round)
classified <- \(text) grepl("^[0-9]+$", text) # "R" retired, "D" disqualified, ...
# a driver who stops after 90% of the race is classified too, so the finish needs the status as well
finished <- \(text, status) classified(text) & grepl("Finished|Lap", status)

now |>
  summarise(points = sum(points), .by = c(team_id, round)) |>
  arrange(team_id, round) |>
  mutate(total = cumsum(points), .by = team_id) |>
  select(team_id, round, total) |>
  write_rows("f1_constructors_2026.json")

now |>
  mutate(gained = if_else(finished(position_text, status) & grid > 0, grid - position, NA)) |>
  summarise(
    team_id = last(team_id), points = sum(points), wins = sum(position == 1), podiums = sum(position <= 3),
    first_on_grid = sum(grid == 1), not_classified = sum(!classified(position_text)),
    finished = sum(!is.na(gained)), average_start = round(mean(grid[!is.na(gained)]), 2),
    places_gained = round(mean(gained, na.rm = TRUE), 2), .by = driver
  ) |>
  filter(finished > 0) |>
  arrange(desc(points), desc(wins), driver) |>
  write_rows("f1_drivers_2026.json")

starters <- results |>
  filter(max(laps) > 10, .by = c(season, round)) |> # Spa 2021 counted after a few laps behind the safety car
  filter(position_text != "W") |>
  mutate(grid = if_else(grid == 0, 99, grid)) # 0 is a start from the pit lane
races <- summarise(starters, follows = cor(rank(grid), rank(position)), .by = c(season, round, circuit))
names <- c(
  monaco = "Monaco", spa = "Spa", monza = "Monza", hungaroring = "Hungaroring", silverstone = "Silverstone",
  suzuka = "Suzuka", marina_bay = "Singapore", interlagos = "Interlagos", catalunya = "Barcelona",
  bahrain = "Bahrain", albert_park = "Melbourne", red_bull_ring = "Austria", americas = "Austin",
  rodriguez = "Mexico City", baku = "Baku", villeneuve = "Montreal", shanghai = "Shanghai", yas_marina = "Abu Dhabi"
)
circuits <- races |>
  summarise(
    before = mean(follows[season <= 2022]), races_before = sum(season <= 2022),
    after = mean(follows[season > 2022]), races_after = sum(season > 2022), .by = circuit
  ) |>
  filter(races_before >= 3, races_after >= 3) |>
  arrange(desc(before)) |>
  transmute(circuit = names[circuit], before = round(before, 3), races_before, after = round(after, 3), races_after)
stopifnot(!anyNA(circuits$circuit))
write_rows(circuits, "f1_circuits_2014_2026.json")

starters |>
  filter(season < 2026, grid <= 20) |>
  summarise(starts = n(), wins = sum(position == 1), .by = grid) |>
  arrange(grid) |>
  write_rows("f1_grid_wins_2014_2025.json")
filter(now, position == 1) |>
  select(round, driver, team_id, grid) |>
  write_rows("f1_winners_2026.json")

# ---- The CFL's two seasons at ESPN, and the NFL's odds for the recipe ----
espn <- readRDS(file.path(root, "cfl-viz", "espn.rds"))
regular <- filter(espn$cfl, stage == "regular-season")
east <- c("82", "83", "85", "87")
sides <- bind_rows(
  transmute(regular, season, team_id = home_id, rival = away_id, team = home, scored = home_score, allowed = away_score),
  transmute(regular, season, team_id = away_id, rival = home_id, team = away, scored = away_score, allowed = home_score)
)
table <- sides |>
  summarise(
    team = last(team), wins = sum(scored > allowed), losses = sum(scored < allowed), ties = sum(scored == allowed),
    points_for = sum(scored), points_against = sum(allowed), .by = c(season, team_id)
  ) |>
  mutate(division = if_else(team_id %in% east, "East", "West"), points = 2 * wins + ties)
# teams level on points are ranked by the games between them, then by point difference
level <- select(table, season, division, points, team_id)
between <- sides |>
  inner_join(level, by = c("season", "team_id")) |>
  inner_join(rename(level, rival = team_id), by = c("season", "division", "points", "rival")) |>
  summarise(between = mean(scored > allowed), .by = c(season, team_id))
table |>
  left_join(between, by = c("season", "team_id")) |>
  arrange(season, desc(division), desc(points), desc(between), desc(points_for - points_against)) |>
  select(season, division, team_id, team, wins, losses, ties, points_for, points_against) |>
  write_rows("cfl_standings_2021_2022.json")

leads <- function(games) {
  games |>
    mutate(after_three = home_three - away_three, end = home_score - away_score) |>
    filter(!is.na(after_three), after_three != 0, end != 0) |>
    transmute(lead = abs(after_three), held = sign(after_three) == sign(end))
}
both <- bind_rows(CFL = leads(espn$cfl), NFL = leads(espn$nfl), .id = "league") |>
  mutate(size = cut(lead, c(0, 4, 8, 16, Inf), c("1 to 4", "5 to 8", "9 to 16", "17 or more")))
both |>
  summarise(games = n(), held = sum(held), average_lead = round(mean(lead), 2), .by = c(league, size)) |>
  arrange(league, size) |>
  mutate(size = as.character(size)) |>
  write_rows("cfl_nfl_leads_2015_2025.json")
curve <- glm(held ~ 0 + lead, binomial, filter(both, league == "NFL"))
tibble(lead = 1:28) |>
  mutate(share = round(unname(predict(curve, tibble(lead), type = "response")), 4)) |>
  write_rows("nfl_lead_curve_2015_2025.json")

# ---- The OHL, WHL and QMJHL in 2025-26 ----
games <- readRDS(file.path(root, "junior-hockey-viz", "hockeytech.rds"))$games
bind_rows(
  transmute(games, league, game_id, date, team_id = home_id, team = home, goals = home_goals, against = away_goals),
  transmute(games, league, game_id, date, team_id = away_id, team = away, goals = away_goals, against = home_goals)
) |>
  filter(n() >= 20, .by = c(league, team_id)) |> # a few games are against teams from another league
  arrange(date, game_id) |>
  mutate(second_night = coalesce(date - lag(date) == 1, FALSE), .by = c(league, team_id)) |>
  summarise(
    team = sub(",", "", last(team)), # the QMJHL's feed writes "Moncton, Wildcats"
    games = n(), wins = sum(goals > against), goals_for = sum(goals), goals_against = sum(against),
    second_nights = sum(second_night), .by = c(league, team_id)
  ) |>
  arrange(league, desc(wins / games), desc(goals_for - goals_against)) |>
  write_rows("chl_teams_2025_26.json")
