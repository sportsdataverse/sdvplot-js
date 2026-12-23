import { beforeEach, expect, test, vi } from "vitest";
import { InputError, UnresolvedTeamError, resetWarnings, setWarningHandler } from "../src/errors.js";
import { preloadAll } from "../src/index-data.js";
import { cleanNames } from "../src/names.js";
import { resolve, resolveSync, suggest } from "../src/resolve.js";
import { EXPLICIT_ONLY, PRIORITY } from "../src/types.js";

beforeEach(() => {
  resetWarnings();
  setWarningHandler(() => {});
});

test("scalar in, scalar out; array in, array out; float-origin id equals int (Review Focus 1)", async () => {
  const kc = await resolve("KC", "nfl");
  expect(typeof kc).toBe("string");
  expect(await resolve([kc!, Number(kc), `${kc}.0`], "nfl")).toEqual([kc, kc, kc]);
});

test("reused code without season means current holder (Review Focus 2)", async () => {
  const [lv, oak] = await resolve(["LV", "OAK"], "nfl");
  expect(oak).toBe(lv);
});

test("unknown → undefined + one warning; strict throws", async () => {
  const spy = vi.fn();
  setWarningHandler(spy);
  expect(await resolve(["KC", "ZZZ", "ZZZ"], "nfl")).toEqual([expect.any(String), undefined, undefined]);
  expect(spy).toHaveBeenCalledTimes(1);
  await expect(resolve("ZZZ", "nfl", { strict: true })).rejects.toThrow(UnresolvedTeamError);
});

test("auto never reads an NCAA id, and the warning names the id system", async () => {
  // 513 is Notre Dame at the NCAA and Dakota Wesleyan at ESPN, which the index does not hold
  const spy = vi.fn();
  setWarningHandler(spy);
  const hint = 'if they are NCAA ids, pass idSystem: "ncaa"';
  for (const league of ["mbb", "wbb"] as const) {
    expect(await resolve(["513", 513, "513.0"], league)).toEqual([undefined, undefined, undefined]);
    expect(spy.mock.lastCall?.[0]).toContain(hint);
    expect(await resolve(["513", 513], league, { idSystem: "ncaa" })).toEqual(["87", "87"]);
    expect(await resolve("87", league)).toBe("87");
    await expect(resolve("513", league, { strict: true })).rejects.toThrow(hint);
    await expect(cleanNames("513", league, { strict: true })).rejects.toThrow(hint);
  }
  expect(spy).toHaveBeenCalledTimes(2);
  await resolve("nobody", "mbb");
  expect(spy.mock.lastCall?.[0]).not.toContain("NCAA");
});

test("auto and the systems it never tries do not overlap", () => {
  expect([...EXPLICIT_ONLY].sort()).toEqual(["cbs", "fox", "ncaa", "nhl_id", "on3", "sports247"]);
  expect(PRIORITY.filter((s) => (EXPLICIT_ONLY as readonly string[]).includes(s))).toEqual([]);
});

test("unknown league / id system / season out of bounds are InputError", async () => {
  await expect(resolve("KC", "nlf" as never)).rejects.toThrow(InputError);
  await expect(resolve("KC", "nfl", { idSystem: "espn-id" as never })).rejects.toThrow(InputError);
  await expect(resolve("KC", "nfl", { season: 1800 })).rejects.toThrow(InputError);
});

test("resolveSync works after preloadAll and suggest never guesses", async () => {
  await preloadAll();
  expect(resolveSync("KC", "nfl")).toBe(resolveSync("Kansas City Chiefs", "nfl"));
  const s = await suggest("Kansas Cty Chiefs", "nfl", { n: 2 });
  expect(s[0]?.[1]).toBe("Kansas City Chiefs");
});

test("suggest matches Python's difflib order, including ties (key descending)", async () => {
  const s = await suggest("CAL", "nfl");
  expect(s.map(([id]) => id)).toEqual(["6", "5", "11", "29", "33"]);
  expect((await suggest("Kansas Cty Chiefs", "nfl")).map(([id]) => id)).toEqual(["12"]);
});

test("casefold ß resolves; NHL has no league floor so 1975 is allowed", async () => {
  expect(await resolve("Preußen Münster", "soccer")).toBeDefined();
  expect(await resolve("WPG", "nhl", { season: 1975 })).toBe("28");
});
