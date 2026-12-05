// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { AxisBottom, AxisLeft, AxisRight, AxisTop } from "@visx/axis";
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
    expect(img?.getAttribute("aria-label")).toBe("3139477 headshot");
  });

  test("`label` names the image after the datum's field, and falls back to the id without one", () => {
    const m = headshotMark({ player: "id", league: "nfl", label: "name" });
    const named = svg(m({ x: 1, y: 1, datum: { id: "3139477", name: "Patrick Mahomes" } })).querySelector(
      "image",
    );
    expect(named?.getAttribute("aria-label")).toBe("Patrick Mahomes headshot");
    expect(
      svg(m({ x: 1, y: 1, datum: { id: "3139477" } }))
        .querySelector("image")
        ?.getAttribute("aria-label"),
    ).toBe("3139477 headshot");
    expect(
      svg(m({ x: 1, y: 1, datum: { id: "3139477", name: "" } }))
        .querySelector("image")
        ?.getAttribute("aria-label"),
    ).toBe("3139477 headshot");
  });

  test("alpha sets the opacity; a datum with no id, or a position that is not a number, draws nothing", () => {
    const m = headshotMark({ player: "id", league: "nfl", alpha: 0.4 });
    expect(
      svg(m({ x: 1, y: 1, datum: { id: "3139477" } }))
        .querySelector("image")
        ?.getAttribute("opacity"),
    ).toBe("0.4");
    expect(m({ x: 1, y: 1, datum: {} })).toBeNull();
    expect(m({ x: 1, y: Number.NaN, datum: { id: "3139477" } })).toBeNull();
  });

  test("an id that is no headshot draws nothing and warns once", () => {
    const warnings: string[] = [];
    setWarningHandler((m) => warnings.push(m));
    const m = headshotMark({ player: "id", league: "nfl" });
    expect(m({ x: 1, y: 1, datum: { id: "not-an-id" } })).toBeNull();
    expect(m({ x: 1, y: 1, datum: { id: "not-an-id" } })).toBeNull();
    expect(warnings).toHaveLength(1);
    setWarningHandler(null);
  });
});

describe("logoTick, in visx's own axes", () => {
  // two bands of 100 px: a band scale's ticks sit at its centres, 50 and 150
  const scale = scaleBand<string>({ domain: [KC, BUF], range: [0, 200] });
  const L = 6; // tickLength
  const GAP = 2.5; // 0.25em of visx's default 10px label
  const draw = (axis: ReactElement) =>
    render(
      <svg role="img" aria-label="test">
        {axis}
      </svg>,
    ).container;
  const imgs = (c: Element) => [...c.querySelectorAll("image")];
  const at = (c: Element, team: string) => {
    const img = imgs(c).find((i) => i.getAttribute("href") === URL_OF(team));
    if (!img) throw new Error(`no logo for ${team}`);
    return box(img);
  };
  const tick = logoTick({ league: "nfl", size: 20 });

  test("a bottom axis: each logo is centred on its band and starts under the tick", () => {
    const c = draw(<AxisBottom scale={scale} tickLength={L} tickComponent={tick} />);
    expect(imgs(c)).toHaveLength(2);
    const [kc, buf] = [at(c, KC), at(c, BUF)];
    expect(kc.x + kc.width / 2).toBeCloseTo(50);
    expect(buf.x + buf.width / 2).toBeCloseTo(150);
    // visx hands a bottom tick y = tickLength + the label's font size (10); the logo starts at the tick's end + 0.25em
    expect(kc.y).toBeCloseTo(L + GAP);
    expect(buf.y).toBeCloseTo(L + GAP);
    expect(kc.height).toBe(20);
  });

  test("a left axis: right-aligned to the tick, a gap short of it, centred on the band's y", () => {
    const c = draw(
      <AxisLeft
        scale={scale}
        tickLength={L}
        tickComponent={logoTick({ league: "nfl", size: 20, orientation: "left" })}
      />,
    );
    for (const [team, centre] of [
      [KC, 50],
      [BUF, 150],
    ] as const) {
      const a = at(c, team);
      expect(a.x + a.width).toBeCloseTo(-L - GAP);
      expect(a.y + a.height / 2).toBeCloseTo(centre);
    }
  });

  test("a top axis: above the tick, a gap clear of it, centred on the band's x", () => {
    const c = draw(
      <AxisTop
        scale={scale}
        tickLength={L}
        tickComponent={logoTick({ league: "nfl", size: 20, orientation: "top" })}
      />,
    );
    for (const [team, centre] of [
      [KC, 50],
      [BUF, 150],
    ] as const) {
      const a = at(c, team);
      expect(a.y + a.height).toBeCloseTo(-L - GAP);
      expect(a.x + a.width / 2).toBeCloseTo(centre);
    }
  });

  test("a right axis: to the right of the tick, a gap clear of it, centred on the band's y", () => {
    const c = draw(
      <AxisRight
        scale={scale}
        tickLength={L}
        tickComponent={logoTick({ league: "nfl", size: 20, orientation: "right" })}
      />,
    );
    for (const [team, centre] of [
      [KC, 50],
      [BUF, 150],
    ] as const) {
      const a = at(c, team);
      expect(a.x).toBeCloseTo(L + GAP);
      expect(a.y + a.height / 2).toBeCloseTo(centre);
    }
  });

  test("the gap follows the label's font size, and the bottom offset visx adds follows it too", () => {
    const c = draw(
      <AxisBottom scale={scale} tickLength={L} tickLabelProps={{ fontSize: 20 }} tickComponent={tick} />,
    );
    expect(at(c, KC).y).toBeCloseTo(L + 5); // visx adds 20, the logo takes it back, then 0.25em of 20
  });

  test("the distinct teams get distinct centres", () => {
    const c = draw(<AxisBottom scale={scale} tickComponent={tick} />);
    const xs = imgs(c).map((i) => box(i).x + box(i).width / 2);
    expect(new Set(xs.map((x) => Math.round(x))).size).toBe(2);
  });

  test("a tick that is no team keeps a text label that is visx's own, at its position and in its style", () => {
    const warnings: string[] = [];
    setWarningHandler((m) => warnings.push(m));
    const odd = scaleBand<string>({ domain: ["Nobody"], range: [0, 100] });
    const sides = [
      ["bottom", AxisBottom],
      ["left", AxisLeft],
      ["top", AxisTop],
      ["right", AxisRight],
    ] as const;
    for (const [side, Axis] of sides)
      for (const tickLabelProps of [
        {} as Record<string, never>,
        { fontSize: 14, fill: "crimson", fontFamily: "Georgia", dy: "0.5em" },
      ]) {
        const mine = draw(
          <Axis
            scale={odd}
            tickComponent={logoTick({ league: "nfl", orientation: side })}
            tickLabelProps={tickLabelProps}
          />,
        );
        const stock = draw(<Axis scale={odd} tickLabelProps={tickLabelProps} />);
        const m = mine.querySelector("text") as Element;
        const s = stock.querySelector("text") as Element;
        const sw = s.parentElement as Element; // visx's Text wraps its <text> in an <svg> carrying dx, dy
        const label = `${side} ${JSON.stringify(tickLabelProps)}`;
        expect(m.textContent, label).toBe("Nobody");
        for (const a of ["x", "y", "font-family", "font-size", "fill", "text-anchor"])
          expect(m.getAttribute(a), `${label} ${a}`).toBe(s.getAttribute(a));
        expect(m.getAttribute("dx") ?? "0", `${label} dx`).toBe(sw.getAttribute("x") ?? "0");
        expect(m.getAttribute("dy") ?? "0", `${label} dy`).toBe(sw.getAttribute("y") ?? "0");
        expect(imgs(mine)).toHaveLength(0);
      }
    expect(warnings.length).toBeGreaterThan(0);
    setWarningHandler(null);
  });

  test("markType, variant, season and embed reach the logo", () => {
    const c = (o: object) =>
      draw(<AxisBottom scale={scale} tickComponent={logoTick({ league: "nfl", ...o })} />);
    const wordmark = c({ markType: "wordmark" });
    expect(imgs(wordmark).map((i) => i.getAttribute("href"))).toEqual([
      URL_OF(KC, { markType: "wordmark" }),
      URL_OF(BUF, { markType: "wordmark" }),
    ]);
    expect(URL_OF(KC, { markType: "wordmark" })).not.toBe(URL_OF(KC));
    expect(imgs(wordmark)[0]?.getAttribute("data-sdv-kind")).toBe("wordmark");
    const dark = c({ variant: "dark" });
    expect(imgs(dark)[0]?.getAttribute("href")).toBe(URL_OF(KC, { variant: "dark" }));
    const old = c({ season: 2005 });
    expect(imgs(old)[0]?.getAttribute("href")).toBe(URL_OF(KC, { season: 2005 }));
    const embed = new Map([[URL_OF(KC), "data:image/png;base64,AAAA"]]);
    const e = c({ embed });
    expect(imgs(e)[0]?.getAttribute("href")).toBe("data:image/png;base64,AAAA");
    expect(imgs(e)[1]?.getAttribute("href")).toBe(URL_OF(BUF));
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
