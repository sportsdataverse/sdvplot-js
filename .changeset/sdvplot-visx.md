---
"@sportsdataverse/sdvplot": minor
---

New subpath `@sportsdataverse/sdvplot/visx`: team logos as a visx axis' `tickComponent` (`logoTick`; a tick with no logo is drawn as visx's `<Text>` draws it; `orientation` for the axis' side, else read from the tick's `textAnchor`), team logos and player headshots as marks you place at your scales' output (`logoMark`, `headshotMark`, with a `key` option for use in a `.map`, and a `label` option naming the datum field used as a headshot's accessible name), `teamColorPalette` (with `background`, every colour keeps 3:1 contrast) and `embedSources`. It never imports `@visx/*`, so it adds no peer dependency.
