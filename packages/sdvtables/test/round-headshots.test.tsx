// @vitest-environment jsdom
import type { ReactElement } from "react";
import { expect, test } from "vitest";
import { gridOptions } from "../src/aggrid.js";
import { prepare, renderHTML } from "../src/html/index.js";
import { type TableSpec, TableSpecError, defineTable } from "../src/index.js";
import { dataGridProps } from "../src/mui.js";
import { type CellPart, tanstackTable } from "../src/tanstack-table.js";
import { STANDINGS, type Standing } from "./fixtures/standings.js";

const rows = STANDINGS.slice(0, 2);
const spec = defineTable<Standing>()
  .columns((c) => [c.headshot("qb_espn_id", { league: "nfl", height: 40, clip: "circle" })])
  .build();
const dom = (html: string): Element => {
  const d = document.createElement("div");
  d.innerHTML = html;
  return d;
};
function expectRound(img: HTMLElement | null | undefined, px: number): void {
  expect(img?.style.width).toBe(`${px}px`);
  expect(img?.style.height).toBe(`${px}px`);
  expect(img?.style.borderRadius).toBe("50%");
  expect(img?.style.objectFit).toBe("cover");
  expect(img?.style.objectPosition).toMatch(/top/);
}

test('HTML: clip: "circle" crops a headshot cell, and markClip a headshot beside a value', async () => {
  await prepare(spec);
  expectRound(dom(renderHTML(spec, rows)).querySelector<HTMLElement>("img.sdvt-mark"), 40);
  const marked = defineTable<Standing>()
    .columns((c) => [
      c.mergeStack("qb", "team", {
        mark: "headshot",
        markKey: "qb_espn_id",
        markHeight: 24,
        markClip: "circle",
        league: "nfl",
      }),
    ])
    .build();
  await prepare(marked);
  expectRound(dom(renderHTML(marked, rows)).querySelector<HTMLElement>("img.sdvt-mark"), 24);
});

test("MUI, AG Grid and TanStack cells are round too", () => {
  const mui = dataGridProps(spec, rows).columns[0]?.renderCell?.({
    value: rows[0]?.qb_espn_id,
    row: rows[0],
  } as never) as ReactElement<{ style: Record<string, string> }>;
  expect(mui.props.style).toMatchObject({ width: "40px", borderRadius: "50%", objectFit: "cover" });

  const Cell = (gridOptions(spec, rows, {}).columnDefs?.[0] as { cellRenderer: new () => never })
    .cellRenderer as unknown as new () => { init(p: object): void; getGui(): HTMLElement };
  const cell = new Cell();
  cell.init({ value: rows[0]?.qb_espn_id, data: rows[0], eGridCell: document.createElement("div") });
  const gui = cell.getGui();
  expectRound(gui instanceof HTMLImageElement ? gui : gui.querySelector("img"), 40);

  const parts: CellPart[] = [];
  const { options } = tanstackTable(spec, rows, {
    features: {} as never,
    render: (p: CellPart) => {
      parts.push(p);
      return "";
    },
  });
  const cellOf = options.columns[0]?.cell as unknown as (ctx: object) => unknown;
  cellOf({ getValue: () => rows[0]?.qb_espn_id, row: { original: rows[0] } });
  expect(parts[0]).toMatchObject({ kind: "headshot", clip: "circle", height: 40 });
});

test("a clip that is not a circle is a spec error", async () => {
  const bad = defineTable<Standing>()
    .columns((c) => [c.headshot("qb_espn_id", { league: "nfl", clip: "square" as never })])
    .build() as TableSpec<Standing>;
  await prepare(bad);
  expect(() => renderHTML(bad, rows)).toThrow(TableSpecError);
  expect(() => renderHTML(bad, [])).toThrow(TableSpecError); // the spec is checked before any row
  expect(() => dataGridProps(bad, rows)).toThrow(TableSpecError);
});
