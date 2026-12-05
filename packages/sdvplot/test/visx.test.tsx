import { cleanup, render } from "@testing-library/react";
import { AxisBottom, AxisLeft } from "@visx/axis";
// @vitest-environment jsdom
import { scaleBand } from "@visx/scale";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { InputError } from "../src/errors.js";
import { HEADSHOT_ASPECT, headshotUrl } from "../src/headshots.js";
import { logoUrlSync, resetWarnings, resolveSync, setWarningHandler } from "../src/index.js";
import { teamColorPalette as rechartsPalette } from "../src/recharts.js";
import { drawnMarks } from "../src/testing/index.js";
import { headshotMark, logoMark, logoTick, teamColorPalette } from "../src/visx.js";
import { BUF, KC } from "./_fixtures.js";

beforeEach(() => resetWarnings());
afterEach(cleanup);

const ID = (t: string) => resolveSync(t, "nfl") as string;
const URL_OF = (t: string, o = {}) => logoUrlSync(t, "nfl", o) as string;
const svg = (el: ReactElement | null) =>
  render(
    <svg role="img" aria-label="test">
      {el}
    </svg>,
  ).container;
const box = (img: Element) => ({
  x: Number(img.getAttribute("x")),
  y: Number(img.getAttribute("y")),
  width: Number(img.getAttribute("width")),
  height: Number(img.getAttribute("height")),
});

describe("logoMark", () => {
  test("draws the datum's team logo centred on (x, y), size px tall at the mark's aspect", () => {
    const el = logoMark({ team: "team", league: "nfl", size: 30 })({ x: 100, y: 50, datum: { team: KC } });
    const img = svg(el).querySelector("image");
    expect(img?.getAttribute("href")).toBe(URL_OF(KC));
    const a = box(img as Element);
    expect(a.height).toBe(30);
    expect(a.x + a.width / 2).toBeCloseTo(100);
    expect(a.y + a.height / 2).toBeCloseTo(50);
    expect(img?.getAttribute("aria-label")).toBe("KC logo");
    expect(drawnMarks(svg(el)).map((m) => [m.id, m.x, m.y, m.url, m.height])).toEqual([
      [ID(KC), 100, 50, URL_OF(KC), 30],
    ]);
  });

  test("reads ESPN ids with idSystem, and draws nothing for a missing or unknown team", () => {
    const warnings: string[] = [];
    setWarningHandler((m) => warnings.push(m));
    const logo = logoMark({ team: "team", league: "nfl", idSystem: "espn" });
    expect(
      svg(logo({ x: 1, y: 1, datum: { team: String(ID(KC)) } }))
        .querySelector("image")
        ?.getAttribute("href"),
    ).toBe(URL_OF(KC));
    expect(logo({ x: 1, y: 1, datum: {} })).toBeNull();
    expect(logo({ x: Number.NaN, y: 1, datum: { team: KC } })).toBeNull();
    expect(logo({ x: 1, y: 1, datum: { team: "Not A Team" } })).toBeNull();
    expect(warnings.length).toBe(1);
    setWarningHandler(null);
  });

  test("size is a px height of 1 or more, alpha is a fraction", () => {
    expect(() => logoMark({ team: "team", league: "nfl", size: 0.1 })).toThrow(InputError);
    expect(() => logoMark({ team: "team", league: "nfl", size: Number.NaN })).toThrow(InputError);
    expect(() => logoMark({ team: "team", league: "nfl", alpha: 2 })).toThrow();
    const el = logoMark({ team: "team", league: "nfl", alpha: 0.5 })({ x: 1, y: 1, datum: { team: KC } });
    expect(svg(el).querySelector("image")?.getAttribute("opacity")).toBe("0.5");
  });

  test("an embed map swaps the url for its data URI", () => {
    const embed = new Map([[URL_OF(KC), "data:image/png;base64,AAAA"]]);
    const el = logoMark({ team: "team", league: "nfl", embed })({ x: 1, y: 1, datum: { team: KC } });
    expect(svg(el).querySelector("image")?.getAttribute("href")).toBe("data:image/png;base64,AAAA");
  });
});

describe("headshotMark", () => {
  test("draws the player's ESPN headshot at the headshot aspect", () => {
    const el = headshotMark({ player: "id", league: "nfl", size: 40 })({
      x: 20,
      y: 30,
      datum: { id: "3139477" },
    });
    const img = svg(el).querySelector("image");
    expect(img?.getAttribute("href")).toBe(headshotUrl("3139477", "nfl", { idSystem: "espn" }));
    const a = box(img as Element);
    expect(a.height).toBe(40);
    expect(a.width / a.height).toBeCloseTo(HEADSHOT_ASPECT);
  });
});

describe("logoTick, in visx's own axes", () => {
  const scale = scaleBand<string>({ domain: [KC, BUF], range: [0, 200] });

  test("AxisBottom's tickComponent draws a logo under each tick", () => {
    const c = render(
      <svg role="img" aria-label="test">
        <AxisBottom scale={scale} tickComponent={logoTick({ league: "nfl", size: 20 })} />
      </svg>,
    ).container;
    const marks = drawnMarks(c);
    expect(marks.map((m) => m.id).sort()).toEqual([ID(KC), ID(BUF)].sort());
    for (const img of c.querySelectorAll("image")) expect(box(img).height).toBe(20);
    // under a bottom axis: the logo's top edge is at the tick's y, centred on its x
    for (const img of c.querySelectorAll("image")) {
      const a = box(img);
      const m = drawnMarks(c).find((d) => d.url === img.getAttribute("href"));
      expect(a.y).toBeCloseTo(Number(m?.y));
      expect(a.x + a.width / 2).toBeCloseTo(Number(m?.x));
    }
  });

  test("a left axis puts the logo to the left of the tick, vertically centred", () => {
    const c = render(
      <svg role="img" aria-label="test">
        <AxisLeft scale={scale} tickComponent={logoTick({ league: "nfl", size: 20, orientation: "left" })} />
      </svg>,
    ).container;
    for (const img of c.querySelectorAll("image")) {
      const a = box(img);
      const m = drawnMarks(c).find((d) => d.url === img.getAttribute("href"));
      expect(a.x + a.width).toBeCloseTo(Number(m?.x));
      expect(a.y + a.height / 2).toBeCloseTo(Number(m?.y));
    }
  });

  test("a tick that is no team keeps its text label", () => {
    const warnings: string[] = [];
    setWarningHandler((m) => warnings.push(m));
    const odd = scaleBand<string>({ domain: ["Nobody", KC], range: [0, 200] });
    const c = render(
      <svg role="img" aria-label="test">
        <AxisBottom scale={odd} tickComponent={logoTick({ league: "nfl" })} />
      </svg>,
    ).container;
    expect(c.querySelectorAll("image")).toHaveLength(1);
    expect([...c.querySelectorAll("text")].map((t) => t.textContent)).toContain("Nobody");
    expect(warnings.length).toBe(1);
    setWarningHandler(null);
  });
});

describe("teamColorPalette", () => {
  test("is the palette the other adapters give", () => {
    expect(teamColorPalette("nfl", [KC, BUF])).toEqual(rechartsPalette("nfl", [KC, BUF]));
    expect(teamColorPalette("nfl", [KC, BUF], { background: "#111111" })).toEqual(
      rechartsPalette("nfl", [KC, BUF], { background: "#111111" }),
    );
  });
});
