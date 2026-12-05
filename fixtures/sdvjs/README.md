# sdv-js snapshots

The data of the five "Workflows with sdv-js" notebooks (`notebooks/src/{scoreboard,win-probability,game-dashboard,ratings,player-trend}.md`).
The "Data from sportsdataverse-js" guide (`docs/docs/guides/sportsdataverse-js.mdx`) draws rows from the standings and
NBA summary snapshots (`examples/src/data.ts`, `SDVJS_*`, checked by `examples/test/sdvjs-data.test.ts`).
Each `<name>.json.gz` is one ESPN response exactly as served, gzipped (zlib level 9); `provenance.json` records its
URL, the sportsdataverse-js call that makes the same request, the capture time (UTC), the size and sha256 of the body
as served (after gunzip), and, for each parse its page runs, the row count and the sha256 of `JSON.stringify(rows)`.
Nothing here is hand-written. `notebooks/scripts/snapshot-sdvjs.ts` writes both (it is never run by a build).

| Snapshot | Request | Captured (UTC) | Bytes | sha256 (as served) | Rows |
| --- | --- | --- | --- | --- | --- |
| `scoreboard_nba_20240317` | `GET https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=20240317` | 2026-10-08T23:31:12Z | 99,102 | `65ba07b2…e459f168` | scoreboard 7 |
| `summary_nfl_401671789` | `GET https://site.api.espn.com/apis/site/v2/sports/football/nfl/summary?event=401671789` (Baltimore at Kansas City, 2024-09-05, 20-27) | 2026-10-08T23:31:13Z | 471,570 | `dbd4ff54…aa2cb5b` | header 1, winprobability 188, drive_plays 188 |
| `summary_nba_401585607` | `GET https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event=401585607` (Toronto at Orlando, 2024-03-17, 96-111) | 2026-10-08T23:31:13Z | 370,326 | `4dcfa422…c5ad7d346` | header 1, plays 450, boxscore_player 27 |
| `standings_nba_2025` | `GET https://site.api.espn.com/apis/v2/sports/basketball/nba/standings?season=2025` (the final 2024-25 standings) | 2026-10-08T23:31:13Z | 171,217 | `bedd4e42…13b50d86` | standings 30 |
| `athlete_gamelog_nba_1966_2024` | `GET https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/athletes/1966/gamelog?season=2024` (LeBron James, 2023-24) | 2026-10-08T22:58:10Z | 787,166 | `a71cffd3…52464695` | athlete_gamelog 82 |

The game log is one capture shared with sportsdataverse-js: it is that repository's
`test/fixtures/espn/athlete_gamelog_nba_1966_2024.json.gz` (captured through
`sdv.nba.espnNbaPlayerGamelog({ athlete_id: '1966', season: 2024 })`, the fixture of its player-form tutorial),
recorded here with `snapshot-sdvjs.ts --from`; the sha256 of the gunzipped bytes is the same in both repositories.

## What a page reads

`notebooks/scripts/build.ts` writes each page's attachment (`notebooks/src/data/sdvjs_<name>.json`) from the
response: the top-level keys in its `keep` list and, for the game log (`cut_links`), every `links` array dropped
(they are most of its bytes). `examples/test/sdvjs-snapshots.test.ts` checks, for every snapshot, that the body hashes
to its recorded sha256 and that both the whole response and the page's cut parse to rows with the recorded sha256. It
then runs the pages' own data steps (`notebooks/src/components/workflows.js`) on the snapshots and re-derives what the
pages state: the 2024-03-17 slate, the 27-20 final and its win-probability swings, one athlete-id type on both sides of
the dashboard's join with every player's charted attempts equal to the box score's FGA, Oklahoma City's +12.9, and the
71 games and 1,822 points of LeBron James's 2023-24 regular season.

## The parser

The rows come from sportsdataverse-js's parser entry, `sportsdataverse/parsers` from npm, at the exact version
`examples/package.json` pins (pnpm-locked). The notebooks keep no copy of their own: `sdvJs()` in
`notebooks/scripts/sdvjs.ts` finds the examples workspace's install and refuses a version range or an install that is
not the pinned version. The build bundles that entry into `notebooks/src/_sdv/sdv-parsers.js` with esbuild (one
minified module, like the chart libraries). The entry also registers KenPom's HTML parser, the one importer of
cheerio; no page parses KenPom, so the bundle swaps cheerio for a stub that throws on use (about 102 KB minified, 33 KB
gzipped, instead of 300 KB and 110 KB). The build fails if anything but `dist/parsers/kenpom.js` imports the stub
(from esbuild's metafile), or if the bundle outgrows 150,000 bytes, so another HTML library cannot come in unnoticed.
It then imports the bundle in Node and checks that every snapshot, both the whole response and the cut its page
attaches, parses to its recorded row sha256. That proves no page parse needs cheerio, for the snapshot payloads; it
says nothing about browser-only behaviour (the bundle's few Node-global uses are guarded reads such as
`globalThis.process?.emitWarning`). In the reader's browser the bundle parses the snapshot and a live response alike,
and the tests import the same install in Node. Nothing is fetched at build or test time beyond the `pnpm install` and
the notebooks' `npm ci` that already run. The pages load no CDN module, and the build fails if Framework would fetch
one or would serve a `sportsdataverse` import from `notebooks/node_modules`.

To move to another sportsdataverse release, change the exact pin in `examples/package.json` and run `pnpm install`. If
the new parser gives other rows for a snapshot, the test and the build fail on its row sha256. Rerecord that
snapshot's hashes from its committed capture, without fetching, by passing its own file and `captured_at` (from
`provenance.json`), one snapshot per run, then recheck the prose:

```sh
cd notebooks && npx tsx scripts/snapshot-sdvjs.ts --from ../fixtures/sdvjs/standings_nba_2025.json.gz \
  --captured-at 2026-10-08T23:31:13Z standings_nba_2025
```

If the guide's rows change too, rewrite them in `examples/src/data.ts` with `cd examples && npx tsx scripts/sdvjs-rows.ts
--write` (`--check` exits 1 while they are stale).

## Refreshing

```sh
cd notebooks && npx tsx scripts/snapshot-sdvjs.ts                     # every snapshot, from ESPN
npx tsx scripts/snapshot-sdvjs.ts standings_nba_2025                     # one
```

A refresh changes the pages' facts, so rerun the test and update the prose it checks. The guide's rows are rewritten from the
new snapshots with `cd examples && npx tsx scripts/sdvjs-rows.ts --write`.
