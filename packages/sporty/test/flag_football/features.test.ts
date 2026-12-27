import { expect, test } from "vitest";
import * as F from "../../src/flag_football/features.js";

const xs = (p: readonly (readonly [number, number])[]) => [
  Math.min(...p.map(([x]) => x)),
  Math.max(...p.map(([x]) => x)),
];
const ys = (p: readonly (readonly [number, number])[]) => [
  Math.min(...p.map(([, y]) => y)),
  Math.max(...p.map(([, y]) => y)),
];

test("boundary lines are outside the field and close its corners; the goal line is in the end zone", () => {
  const end = F.endLine({ featureThickness: 0.1, fieldWidth: 25, boundaryThickness: 0.1 });
  expect(xs(end)).toEqual([0, 0.1]);
  expect(ys(end)).toEqual([-12.6, 12.6]);
  expect(ys(F.sideline({ fieldLength: 50, endzoneLength: 10, featureThickness: 0.1 }))).toEqual([0, 0.1]);
  expect(xs(F.goalLine({ fieldWidth: 25, featureThickness: 0.1 }))).toEqual([0, 0.1]);
});

test("the apron reaches the padding beyond the end line; the half field stops at the goal line", () => {
  const apron = F.fieldApron({
    fieldLength: 50,
    fieldWidth: 25,
    endzoneLength: 10,
    boundaryThickness: 0.5,
    extraApronPadding: 3,
  });
  expect(xs(apron)).toEqual([0, 38.5]);
  expect(ys(apron)).toEqual([-16, 16]);
  expect(xs(F.halfField({ fieldLength: 50, fieldWidth: 25 }))).toEqual([0, 25]);
});

test("marks across the field are centred, a tick starts at its anchor", () => {
  const mark = F.crossLine({ length: 1, featureThickness: 0.1 });
  expect([xs(mark), ys(mark)]).toEqual([
    [-0.05, 0.05],
    [-0.5, 0.5],
  ]);
  expect(ys(F.yardTick({ tickLength: 0.5, featureThickness: 0.1 }))).toEqual([0, 0.5]);
});
