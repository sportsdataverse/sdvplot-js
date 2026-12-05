---
"@sportsdataverse/sporty": minor
---

Behaviour change: `FRAMES["nba-legacy-vertical"]` no longer draws stats.nba.com shots mirrored. It now negates legacy x (`surface_x = -x/10`), so a shot stats.nba.com calls a left-corner three (negative `LOC_X`, the shooter's left facing the basket) lands on the right of a hoop-at-the-bottom court seen from above. Its points now equal `"nba-legacy"` turned by a scene's `rotation: 90`, which they did not before. The same input gives a different output: every shot, zone ring and cell drawn through this frame (sdvplot's `shotCells` and `shotZones` with `frame: "nba-legacy-vertical"` included) moves to the other side of the hoop, and code that worked around the mirror by negating x itself now draws mirrored again and should drop that step. `y`, distances, zone membership and the `"nba-legacy"` frame are unchanged.
