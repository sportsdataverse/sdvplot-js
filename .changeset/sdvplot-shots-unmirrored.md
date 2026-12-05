---
"@sportsdataverse/sdvplot": patch
---

`shotCells` and `shotZones` with `frame: "nba-legacy-vertical"` draw shots on the correct side of the hoop only with a `@sportsdataverse/sporty` that has the unmirrored frame (the release after 0.2.0). sporty 0.2.0 still satisfies the `>=0.2.0 <1` peer range and draws them mirrored: the shooter's left on the screen's left of a hoop-at-the-bottom court. Upgrade sporty alongside sdvplot.
