---
"@sportsdataverse/sdvplot": minor
---

The bundled team index follows sdvplot's `39584485cb03` and covers 94 leagues (was 80). Fourteen are new from ESPN, with 932 teams, their logos and colours: `"pll"` and `"nll"` (lacrosse), `"afl"` (Australian football), `"nrl"` (rugby league), `"rugby"` (rugby union, clubs and countries in one league), `"tgl"` and `"wtgl"` (indoor golf), and the college leagues `"ncaa_mlacrosse"`, `"ncaa_wlacrosse"`, `"ncaa_mvolleyball"`, `"ncaa_wvolleyball"`, `"ncaa_fieldhockey"`, `"ncaa_mwaterpolo"` and `"ncaa_wwaterpolo"`. Their ids are ESPN's.

`surfaceScene()` and `surface()` take a `team` for `"pll"`, `"nll"`, `"ncaa_mlacrosse"` and `"ncaa_wlacrosse"`, and `centerLogo` draws its logo at midfield. They threw `InputError` before.

Team names that ESPN misspells are corrected in the college leagues and in soccer (`"Massachusetts Minutewomen"`, `"Xavier Musketeers"`, `"Franklin Pierce"`), and names lose a trailing space. The old spellings still resolve.
