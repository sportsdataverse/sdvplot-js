// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { Axis, AxisBottom, AxisLeft, AxisRight, AxisTop } from "@visx/axis";
import { scaleBand } from "@visx/scale";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { InputError } from "../src/errors.js";
import { HEADSHOT_ASPECT, headshotUrl, loadGsis } from "../src/headshots.js";
import { loadLeague, logoUrlSync, resetWarnings, resolveSync, setWarningHandler } from "../src/index.js";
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

  test("variant picks the logo variant, and season names a datum field holding each mark's season", async () => {
    await loadLeague("nba"); // NFL's dark logos are its default ones; NBA's differ
    const href = (o: object, datum: object, league: "nfl" | "nba" = "nba") =>
      svg(logoMark({ team: "team", league, ...o })({ x: 1, y: 1, datum }))
        .querySelector("image")
        ?.getAttribute("href");
    const nba = (o = {}) => logoUrlSync("LAL", "nba", o) as string;
    expect(nba({ variant: "dark" })).not.toBe(nba());
    expect(href({ variant: "dark" }, { team: "LAL" })).toBe(nba({ variant: "dark" }));
    expect(href({}, { team: "LAL" })).toBe(nba());
    expect(URL_OF("LV", { season: 2005 })).not.toBe(URL_OF("LV")); // the Raiders' 2005 logo is not today's
    expect(href({ season: "yr" }, { team: "LV", yr: 2005 }, "nfl")).toBe(URL_OF("LV", { season: 2005 }));
    expect(href({ season: "yr" }, { team: "LV", yr: 2024 }, "nfl")).toBe(URL_OF("LV", { season: 2024 }));
  });

  test("given a key, the element carries it, so a .map of marks logs no React key warning", () => {
    const logo = logoMark({ team: "team", league: "nfl" });
    expect(logo({ key: "kc", x: 1, y: 1, datum: { team: KC } })?.key).toBe("kc");
    expect(logo({ x: 1, y: 1, datum: { team: KC } })?.key).toBeNull();
    const errors: unknown[] = [];
    const spy = vi.spyOn(console, "error").mockImplementation((...a) => void errors.push(a));
    svg(<g>{[KC, BUF].map((t) => logo({ key: t, x: 1, y: 1, datum: { team: t } }))}</g>);
    spy.mockRestore();
    expect(errors).toEqual([]);
  });

  test("a position that is undefined (a band scale's miss) draws nothing", () => {
    expect(logoMark({ team: "team", league: "nfl" })({ x: undefined, y: 1, datum: { team: KC } })).toBeNull();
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

  test("idSystem gsis reads nflverse ids (after loadGsis), and embed swaps the url for its data URI", async () => {
    await loadGsis();
    const gsis = headshotUrl("00-0033873", "nfl", { idSystem: "gsis" }) as string;
    expect(gsis).not.toBe(headshotUrl("00-0033873", "nfl", { idSystem: "espn" }));
    const m = headshotMark({ player: "id", league: "nfl", idSystem: "gsis" });
    expect(
      svg(m({ x: 1, y: 1, datum: { id: "00-0033873" } }))
        .querySelector("image")
        ?.getAttribute("href"),
    ).toBe(gsis);
    const embed = new Map([[gsis, "data:image/png;base64,BBBB"]]);
    const e = headshotMark({ player: "id", league: "nfl", idSystem: "gsis", embed });
    expect(
      svg(e({ x: 1, y: 1, datum: { id: "00-0033873" } }))
        .querySelector("image")
        ?.getAttribute("href"),
    ).toBe("data:image/png;base64,BBBB");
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

  test("a tick that is no team draws exactly the markup visx's own <Text> draws, for whatever props the axis gives", () => {
    const warnings: string[] = [];
    setWarningHandler((m) => warnings.push(m));
    const odd = scaleBand<string>({ domain: ["Nobody", "Nowhere"], range: [0, 100] });
    const sides = [
      ["bottom", AxisBottom],
      ["left", AxisLeft],
      ["top", AxisTop],
      ["right", AxisRight],
    ] as const;
    const propsCases: [string, object | (() => object)][] = [
      ["defaults", {}],
      ["styled", { fontSize: 14, fill: "crimson", fontFamily: "Georgia", fontWeight: 700, dy: "0.5em" }],
      ["angle", { angle: -45 }],
      ["verticalAnchor middle", { verticalAnchor: "middle" }],
      ["verticalAnchor start", { verticalAnchor: "start", angle: 30 }],
      ["passed through", { className: "tick-label", opacity: 0.5, style: { letterSpacing: 2 } }],
      ["function form", () => ({ fill: "teal", fontSize: 12, textAnchor: "middle", dy: -3 })],
    ];
    const tickSvgs = (c: Element) => [...c.querySelectorAll(".visx-axis-tick > svg")].map((e) => e.outerHTML);
    for (const [side, A] of sides)
      for (const [name, tickLabelProps] of propsCases) {
        const label = `${side} ${name}`;
        const mine = draw(
          <A
            scale={odd}
            tickComponent={logoTick({ league: "nfl" })}
            tickLabelProps={tickLabelProps as never}
          />,
        );
        const stock = draw(<A scale={odd} tickLabelProps={tickLabelProps as never} />);
        expect(tickSvgs(mine), label).toEqual(tickSvgs(stock));
        expect(tickSvgs(mine), label).toHaveLength(2);
        expect(imgs(mine), label).toHaveLength(0);
      }
    // a generic <Axis>: no per-side defaults at all
    for (const orientation of ["bottom", "left", "top", "right"] as const) {
      const mine = draw(
        <Axis orientation={orientation} scale={odd} tickComponent={logoTick({ league: "nfl" })} />,
      );
      const stock = draw(<Axis orientation={orientation} scale={odd} />);
      expect(tickSvgs(mine), `generic ${orientation}`).toEqual(tickSvgs(stock));
    }
    expect(warnings.length).toBeGreaterThan(0);
    setWarningHandler(null);
  });

  test("a tick at a position that is not finite draws no text, as visx's <Text> does", () => {
    const t = logoTick({ league: "nfl" });
    const mine = render(
      <svg role="img" aria-label="t">
        {t({ x: Number.NaN, y: 3, formattedValue: "Nobody" })}
      </svg>,
    );
    expect(mine.container.querySelector("text")).toBeNull();
  });

  test("without orientation, the side is read from the tick's own label placement", () => {
    const c = (Ax: typeof AxisLeft, o = {}) =>
      draw(<Ax scale={scale} tickLength={L} tickComponent={logoTick({ league: "nfl", size: 20, ...o })} />);
    const left = at(c(AxisLeft), KC);
    expect(left.x + left.width).toBeCloseTo(-L - GAP);
    expect(at(c(AxisRight), KC).x).toBeCloseTo(L + GAP);
    const top = at(c(AxisTop), KC);
    expect(top.y + top.height).toBeCloseTo(-L - GAP);
    expect(at(c(AxisBottom), KC).y).toBeCloseTo(L + GAP);
  });

  test("a tick's idSystem reads an axis of ids", () => {
    const ids = scaleBand<string>({ domain: [String(ID(KC)), String(ID(BUF))], range: [0, 200] });
    const c = draw(<AxisBottom scale={ids} tickComponent={logoTick({ league: "nfl", idSystem: "espn" })} />);
    expect(imgs(c).map((i) => i.getAttribute("href"))).toEqual([URL_OF(KC), URL_OF(BUF)]);
    // the option is passed on: a system these ids are not in reads no team (the label stays text)
    setWarningHandler(() => undefined);
    const other = draw(
      <AxisBottom scale={ids} tickComponent={logoTick({ league: "nfl", idSystem: "nhl_id" })} />,
    );
    setWarningHandler(null);
    expect(imgs(other)).toHaveLength(0);
  });

  test("a font size in CSS px ('40px') sets the gap like the number 40; the bottom offset stays number-only", () => {
    const side = (fontSize: number | string) =>
      at(
        draw(
          <AxisLeft
            scale={scale}
            tickLength={L}
            tickLabelProps={{ fontSize, dx: "-0.25em", dy: "0.25em", textAnchor: "end" }}
            tickComponent={logoTick({ league: "nfl", size: 20 })}
          />,
        ),
        KC,
      );
    expect(side("40px").x).toBeCloseTo(side(40).x); // gap 10, not 2.5
    expect(side("40").x).toBeCloseTo(side(40).x);
    const bottom = draw(
      <AxisBottom scale={scale} tickLength={L} tickLabelProps={{ fontSize: "40px" }} tickComponent={tick} />,
    );
    expect(at(bottom, KC).y).toBeCloseTo(L + 10); // visx adds max(10, 0); the logo takes back 10, then 0.25em of 40
  });

  test("the fallback label is one line: width, scaleToFit, lineHeight and capHeight are not SVG attributes on it", () => {
    const t = logoTick({ league: "nfl" });
    const c = render(
      <svg role="img" aria-label="t">
        {t({
          x: 10,
          y: 5,
          formattedValue: "Nobody",
          width: 50,
          scaleToFit: "shrink-only",
          lineHeight: "2em",
          capHeight: "1em",
        })}
      </svg>,
    ).container;
    const text = c.querySelector("text") as Element;
    expect(text.textContent).toBe("Nobody");
    for (const a of ["width", "scaletofit", "lineheight", "capheight"])
      expect(text.hasAttribute(a), a).toBe(false);
  });

  test("a font size given as a string does not move a bottom logo into the tick line", () => {
    const c = draw(
      <AxisBottom scale={scale} tickLength={L} tickLabelProps={{ fontSize: "14" }} tickComponent={tick} />,
    );
    // visx adds max(10, 0) for a string size; the logo takes back that 10, then 0.25em of 14
    expect(at(c, KC).y).toBeCloseTo(L + 3.5);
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
    const raiders = draw(
      <AxisBottom
        scale={scaleBand<string>({ domain: ["LV"], range: [0, 100] })}
        tickComponent={logoTick({ league: "nfl", season: 2005 })}
      />,
    );
    expect(imgs(raiders)[0]?.getAttribute("href")).toBe(URL_OF("LV", { season: 2005 }));
    expect(URL_OF("LV", { season: 2005 })).not.toBe(URL_OF("LV"));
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
