---
"@sportsdataverse/sdvplot": minor
---

New subpath `@sportsdataverse/sdvplot/visx`: team logos as a visx axis' `tickComponent` (`logoTick`, unresolved ticks keep their text, `orientation` for the axis' side), team logos and player headshots as marks you place at your scales' output (`logoMark`, `headshotMark`), `teamColorPalette` (with `background`, every colour keeps 3:1 contrast) and `embedSources`. It never imports `@visx/*`, so it adds no peer dependency.
