# Write the 2026 golf, tennis, UFC and NASCAR rows to fixtures/examples, from sdvplotR's article fixture
# (vignettes/fixtures/individual-sports-viz/espn.rds; its README there says how it was captured). Golf is reduced to one
# row an event: its winner, and the player who led alone after three rounds. `photo` says whether ESPN had a photo of
# the player when this ran, because a browser draws nothing for one it does not have.
#
#   Rscript tools/sample-data/individual_sports.R [path/to/sdvplotR]     (default ../sdvplotR; needs jsonlite, curl, dplyr)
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
has_photo <- function(player_id, sport) {
  vapply(player_id, function(id) {
    url <- sprintf("https://a.espncdn.com/i/headshots/%s/players/full/%s.png", sport, id)
    curl::curl_fetch_memory(url, curl::new_handle(nobody = TRUE))$status_code == 200
  }, logical(1), USE.NAMES = FALSE)
}

espn <- readRDS(file.path(root, "individual-sports-viz", "espn.rds"))
espn$golf |>
  filter(order == 1, !grepl("Presidents Cup|Zurich|Q-School|Hero World Challenge", event)) |>
  select(event, player_id, player) |>
  write_rows("golf_winners_2026.json")
espn$golf |>
  filter(!grepl("zurich|barracuda|tour championship|hero world|q-school", event, ignore.case = TRUE)) |>
  mutate(after3 = r1 + r2 + r3) |>
  filter(!is.na(after3), !is.na(r4)) |>
  group_by(event_no) |>
  filter(n() >= 25) |> # stroke-play events with a full field and four rounds
  arrange(after3, .by_group = TRUE) |>
  summarise(event = event[1], player_id = player_id[1], player = player[1], lead = after3[2] - after3[1], won = order[1] == 1) |>
  filter(lead > 0) |>
  select(-event_no) |>
  mutate(photo = has_photo(player_id, "golf")) |>
  write_rows("golf_leaders_2026.json")
espn$atp |>
  mutate(photo = has_photo(player_id, "tennis")) |>
  write_rows("atp_top_ten_2026.json")
write_rows(espn$ufc, "ufc_335_main_card.json")
write_rows(espn$cup, "nascar_cup_top_ten_2026.json")
