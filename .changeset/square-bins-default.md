---
"@sportsdataverse/sdvplot": minor
---

**Squares are the default bin shape.** `binner`, `binShots`, `leagueIndex` and `sizeCells` bin into squares unless you name hexagons: `{ side: 15 }` is squares and `{ shape: "hex", radius: 15 }` the hexagons, which are unchanged. `{ radius }` or a bare number with no `shape` used to mean hexagons; it now means squares with the area of that hexagon, and warns once. Squares take `radius` without `equalArea: true`. `cellsVsDistance` without a lattice uses squares of the same area as its old hexagons, and `appendLegend`'s size key draws squares unless its `shape` is `"hex"`.

`shotCells` draws the shape its cells were binned in, so hexagon charts need no `shape` and square charts no longer do.

A hexagon `Lattice` now names its shape, `{ shape: "hex", radius }`, in the types and in what `leagueIndex` returns. An index saved by 0.3.0 (`{ radius, cells, zones }`) is still read as hexagons.
