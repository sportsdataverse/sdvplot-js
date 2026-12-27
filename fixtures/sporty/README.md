# sporty oracle fixtures

R truth captured from sportyR's built ggplot layers (every `GeomPolygon` layer in draw order as `layer_NNN.csv`, every `ggfittext` `GeomFitText` layer as `text_NNN.csv` — box centre `x, y`, `label`, `angle`, on its own counter — plus `coord_fixed` limits per display range).

- sportyR: 2.4.6 (git 0299133, sportyR main)
- R: 4.5.3 (flag football); the files of the other ten sports are from R 4.6.1 and sportyR 2.4.5 (git e021040)
- Generated: 2026-12-27 (flag football), 2026-10-30 (the others). sportyR 2.4.6 adds flag football and changes no other surface: on 2026-12-27 all ten were drawn again with it, and every file has the same rows with values within 1.1e-11 of the ones here (the platforms' last digits), so those files were kept
- Command: `pnpm oracle:sporty basketball hockey football soccer baseball tennis volleyball curling lacrosse softball flag_football` (repo root), with `R_LIBS` pointing at a private library holding that sportyR (`R CMD INSTALL --library=<lib> <sportyR checkout>`) and `SPORTYR_REPO` at the checkout

The installed sportyR 2.4.6 build's `surface_dimensions` was verified `all.equal` to the vendored `packages/sporty/data/surface-dimensions.json` at sha256 `6ce76ee5f8bc3395ecd41201f3ff81c9d165a44a2c40625e06b73ef9d945fe2f` (vendored from sportyR git 0299133, DESCRIPTION 2.4.6; the ten other sports' entries are as in 2.4.5). Against the 2.4.0 fixtures, every arc moves in its last digits (sportyR 2.4.1 draws circles with `cospi()`/`sinpi()`); sportyR 2.4.1 leaves out a feature with no area and no visible outline, so zero-thickness lines lose their layers (basketball, football, lacrosse); and the hockey and lacrosse rings follow sportyR 2.4.1-2.4.5 (#79/#85, #89, #90, #92, #94). A 0-row polygon layer (the goal fan of a fan-less lacrosse league) draws nothing and gets no fixture. For one league per sport (basketball nba, hockey nhl, football ncaa, soccer epl, baseball mlb, tennis atp, volleyball fivb, curling wcf, lacrosse ncaaw, softball ncaa, flag_football ifaf) the league folder also holds `units_<u>/` (the surface drawn in each other unit of m, ft and in: polygons, labels and `bbox_full.csv`) and `trans_10_-5/` (x_trans = 10, y_trans = -5), which check sportyR #74 and #76. The oracle stops before writing anything if that check fails, and records the sha in `VERSION`; `packages/sporty/test/fixtures-version.test.ts` fails CI when the vendored JSON, its sportyR version or its checkout no longer match `VERSION`.

Never hand-edit; a mismatch is a TS bug. Consumed by `packages/sporty/test/parity.test.ts`.

## basketball

Polygon layers per league (each also has 7 `bbox_*.csv`): fiba 56, nba 104, nba_g_league 104, ncaa 90, nfhs 58, wnba 104.

## hockey

Polygon layers per league (each also has 8 `bbox_*.csv`): ahl 63, echl 63, iihf 63, ncaa 63, nhl 63, nwhl 63, ohl 63, phf 63, pwhl 61 (no goaltender trapezoid), qmjhl 63, ushl 63.

## football

Polygon / text layers per league (each also has 8 `bbox_*.csv`): cfl 490 / 42, ncaa 428 / 36, nfhs11 424 / 36, nfhs6 344 / 28, nfhs8 344 / 28, nfhs9 344 / 28, nfl 428 / 36. Each yard number is a transparent bounding-box polygon followed by its text layer.

## flag_football

Polygon / text layers per league (each also has 5 `bbox_*.csv`): ifaf 214 / 8, ifaf7 218 / 8, nfhs_a 17 / 0, nfhs_b 18 / 0, nfhs_c 18 / 0, nfhs_d 17 / 0, nfl_flag 95 / 0. Each yard number is a transparent box polygon (rotated with the field) followed by its text layer.

## soccer

Polygon layers per league (each also has 7 `bbox_*.csv`): epl 35, fifa 35, mls 35, ncaa 31, nwsl 35.

## tennis

Polygon layers per league (each also has 7 `bbox_*.csv`): atp 23, ita 23, itf 23, ncaa 23, usta 23, wta 23. The display-range fixtures use sportyR's own `receivicehalf` spelling; the correct `receive half` is not in its `switch` (R falls back to full), so it has no fixture (documented divergence 4).
## baseball

Polygon layers per league (each also has 3 `bbox_*.csv`): little_league 14, milb 14, mlb 14, ncaa 14, nfhs 14, pony 14.
## curling

Polygon layers per league (each also has 4 `bbox_*.csv`): curling canada 30, wcf 30.
## lacrosse

Polygon layers per league (each also has 5 `bbox_*.csv`): ncaam 39, ncaaw 60, nll 49, pll 33, usam 37, usaw 60, world_lacrosse 49 (ncaaw/usaw add 4 goal-fan hash-mark separations × 4 copies; the others have no goal fan). Native units differ by league (ncaam/pll/usam yd, ncaaw/usaw m, nll/world_lacrosse ft).
## softball

Polygon layers per league (each also has 3 `bbox_*.csv`): ncaa 17.
## volleyball

Polygon layers per league (each also has 5 `bbox_*.csv`): fivb 39, ncaa 39, usa_volleyball 39 (the league `usa volleyball` is stored as `usa_volleyball`). The substitution-zone dash site loops `substitution_zone_rep_pattern` (5) times, 4 reflected copies each.
