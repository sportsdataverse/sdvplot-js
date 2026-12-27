import type { Color } from "../scene.js";

/**
 * One name per sportyR `flag_football_*` builder (prefix dropped), plus the two yard-number layers `geom_flag_football()`
 * draws itself: `yard_number` (TextFeature) and `yard_number_box` (its transparent ggplot box).
 */
export const FLAG_FOOTBALL_FEATURES = [
  "field_apron",
  "half_field",
  "endzone",
  "end_line",
  "sideline",
  "goal_line",
  "yard_line",
  "yard_tick",
  "no_run_zone_dash",
  "try_mark",
  "yard_number",
  "yard_number_box",
] as const;
export type FlagFootballFeature = (typeof FLAG_FOOTBALL_FEATURES)[number];

/** Verbatim keys of the `switch(tolower(display_range))` in sportyR `geom_flag_football()` (9). */
export const FLAG_FOOTBALL_DISPLAY_RANGES = [
  "full",
  "in_bounds_only",
  "in bounds only",
  "offense",
  "offence",
  "offensive_half_field",
  "defense",
  "defence",
  "defensive_half_field",
] as const;
export type FlagFootballDisplayRange = (typeof FLAG_FOOTBALL_DISPLAY_RANGES)[number];

/** The 12 argument names of `flag_football_features_set_colors()`, in R's declaration order. */
export const FLAG_FOOTBALL_COLOR_KEYS = [
  "plot_background",
  "field_apron",
  "field",
  "endzone",
  "end_line",
  "sideline",
  "goal_line",
  "yard_line",
  "yard_tick",
  "yard_number",
  "no_run_zone_line",
  "try_mark",
] as const;
export type FlagFootballColorKey = (typeof FLAG_FOOTBALL_COLOR_KEYS)[number];

const GRASS = "#196f0c";
const WHITE = "#ffffff";

/** Defaults of `flag_football_features_set_colors()` (R's plot_background default is NULL; transparent here). */
export const FLAG_FOOTBALL_DEFAULT_COLORS: Readonly<Record<FlagFootballColorKey, Color>> = {
  plot_background: "#ffffff00",
  field_apron: GRASS,
  field: GRASS,
  endzone: GRASS,
  end_line: WHITE,
  sideline: WHITE,
  goal_line: WHITE,
  yard_line: WHITE,
  yard_tick: WHITE,
  yard_number: WHITE,
  no_run_zone_line: WHITE,
  try_mark: WHITE,
};
