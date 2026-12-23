# Write the 2025-26 captures of five leagues outside North America to fixtures/examples, from sdvplotR's article
# fixtures (vignettes/fixtures/{intl-basketball-viz,euro-hockey-viz}/standings.rds; its README there says how they were
# captured). Every row and column is kept, one JSON object a line; ACB's rows are put in table order.
#
#   Rscript tools/sample-data/world_standings.R [path/to/sdvplotR]     (default ../sdvplotR; needs jsonlite)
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

basketball <- readRDS(file.path(root, "intl-basketball-viz", "standings.rds"))
hockey <- readRDS(file.path(root, "euro-hockey-viz", "standings.rds"))
write_rows(basketball$euroleague, "euroleague_standings_2025_26.json")
write_rows(basketball$acb[order(basketball$acb$position), ], "acb_standings_2025_26.json")
write_rows(basketball$bleague, "bleague_standings_2025_26.json")
write_rows(hockey$magnus, "magnus_standings_2025_26.json")
hockey$shl_games$date <- format(hockey$shl_games$date)
write_rows(hockey$shl_games, "shl_games_2025_26.json")
