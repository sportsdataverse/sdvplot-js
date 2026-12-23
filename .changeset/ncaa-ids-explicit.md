---
"@sportsdataverse/sdvplot": minor
---

`idSystem: "auto"` no longer reads a value as an NCAA (stats.ncaa.org) id. Those numbers are also other schools' ESPN ids, so an ESPN id the index does not hold came back as the wrong school: 513, Dakota Wesleyan at ESPN, answered Notre Dame, which is 513 at the NCAA. Pass `idSystem: "ncaa"` for NCAA ids, as with `"fox"`, `"cbs"`, `"sports247"` and `"on3"`. The warning for a value that did not resolve says so when the value is a known NCAA id. This matches sdvplot (Python) and sdvplotR.
