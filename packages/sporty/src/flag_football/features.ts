import type { Point } from "../scene.js";
import { createRectangle } from "../shapes.js";

// No flag football feature has an arc, so no builder takes `npoints`.

/** flag_football_field_apron: half of the ground under the field, out to the padding beyond the boundary lines. */
export const fieldApron = ({
  fieldLength = 0,
  fieldWidth = 0,
  endzoneLength = 0,
  boundaryThickness = 0,
  extraApronPadding = 0,
}: {
  fieldLength?: number;
  fieldWidth?: number;
  endzoneLength?: number;
  boundaryThickness?: number;
  extraApronPadding?: number;
} = {}): Point[] => {
  const w = fieldWidth / 2 + boundaryThickness + extraApronPadding;
  return createRectangle(0, fieldLength / 2 + endzoneLength + boundaryThickness + extraApronPadding, -w, w);
};

/** flag_football_half_field: midfield to the goal line. */
export const halfField = ({
  fieldLength = 0,
  fieldWidth = 0,
}: { fieldLength?: number; fieldWidth?: number } = {}): Point[] =>
  createRectangle(0, fieldLength / 2, -fieldWidth / 2, fieldWidth / 2);

/** flag_football_endzone: from the goal line (x = 0) back. */
export const endzone = ({
  endzoneLength = 0,
  fieldWidth = 0,
}: { endzoneLength?: number; fieldWidth?: number } = {}): Point[] =>
  createRectangle(0, endzoneLength, -fieldWidth / 2, fieldWidth / 2);

/** flag_football_end_line: outside the end zone, wide enough to close the corners with the sidelines. */
export const endLine = ({
  featureThickness = 0,
  fieldWidth = 0,
  boundaryThickness = 0,
}: { featureThickness?: number; fieldWidth?: number; boundaryThickness?: number } = {}): Point[] => {
  const w = fieldWidth / 2 + boundaryThickness;
  return createRectangle(0, featureThickness, -w, w);
};

/** flag_football_sideline: outside the field, midfield to the back of the end zone. */
export const sideline = ({
  fieldLength = 0,
  endzoneLength = 0,
  featureThickness = 0,
}: { fieldLength?: number; endzoneLength?: number; featureThickness?: number } = {}): Point[] =>
  createRectangle(0, fieldLength / 2 + endzoneLength, 0, featureThickness);

/** flag_football_goal_line: its field-side edge on x = 0, so the line is in the end zone. */
export const goalLine = ({
  fieldWidth = 0,
  featureThickness = 0,
}: { fieldWidth?: number; featureThickness?: number } = {}): Point[] =>
  createRectangle(0, featureThickness, -fieldWidth / 2, fieldWidth / 2);

/** flag_football_yard_line, _no_run_zone_dash and _try_mark: `length` across the field, centred on (0, 0). */
export const crossLine = ({
  length = 0,
  featureThickness = 0,
}: { length?: number; featureThickness?: number } = {}): Point[] =>
  createRectangle(-featureThickness / 2, featureThickness / 2, -length / 2, length / 2);

/** flag_football_yard_tick: `tickLength` up from y = 0. */
export const yardTick = ({
  tickLength = 0,
  featureThickness = 0,
}: { tickLength?: number; featureThickness?: number } = {}): Point[] =>
  createRectangle(-featureThickness / 2, featureThickness / 2, 0, tickLength);
