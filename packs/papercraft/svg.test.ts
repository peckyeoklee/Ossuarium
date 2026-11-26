import { describe, expect, it } from "vitest";
import { fixtures } from "./fixtures";
import { planFixture } from "./scripts/plan";
import { renderSheetSvg } from "./svg";
import { layoutSheets, type Sheet } from "./verdict";

const count = (svg: string, pattern: RegExp) => svg.match(pattern)?.length ?? 0;
const sum = (sheet: Sheet, f: (p: Sheet["placements"][number]) => number) => sheet.placements.reduce((s, p) => s + f(p), 0);

const sheets = await Promise.all(fixtures.map(async (f) => layoutSheets((await planFixture(f))!))).then((all) => all.flat());

describe("renderSheetSvg", () => {
  it("draws an A4 page in millimetres", () => {
    const svg = renderSheetSvg(sheets[0]!);
    expect(svg).toContain('viewBox="0 0 210 297"');
    expect(svg).toContain('width="210mm" height="297mm"');
  });

  it.each(sheets.map((s, i) => [i, s] as const))("sheet %i: folds dashed, cuts solid, one shaded glue tab per tab", (_, sheet) => {
    const svg = renderSheetSvg(sheet);
    const tabs = sum(sheet, (p) => p.net.tabs.length);
    const folds = sum(sheet, (p) => p.net.edges.filter((e) => e.kind === "fold").length);
    const cuts = sum(sheet, (p) => p.net.edges.filter((e) => e.kind === "cut").length);
    const glueFaces = sum(sheet, (p) => (p.category !== "body" && p.net.faces.some((f) => f.id === p.net.attach.join) ? 1 : 0));
    expect(count(svg, /<line class="fold"/g)).toBe(folds + tabs);
    expect(count(svg, /<line class="cut"/g)).toBe(cuts - tabs + 3 * tabs + 1);
    expect(count(svg, /<polygon class="tab"/g)).toBe(tabs + glueFaces);
    expect(count(svg, />glue[ <]/g) + count(svg, /: glue here</g) + count(svg, />fold back to stand</g)).toBe(tabs + glueFaces);
  });

  it.each(sheets.map((s, i) => [i, s] as const))("sheet %i: each tab letter is on the tab and on its mate edge", (_, sheet) => {
    const svg = renderSheetSvg(sheet);
    const letters = sheet.placements.flatMap((p) => p.net.tabs.map((t) => t.label).filter((l) => l !== ""));
    expect(count(svg, /class="letter"/g)).toBe(letters.length);
    for (const l of new Set(letters)) {
      expect(count(svg, new RegExp(`>glue ${l}<`, "g"))).toBe(count(svg, new RegExp(`class="letter"[^>]*>${l}<`, "g")));
    }
  });

  it.each(sheets.map((s, i) => [i, s] as const))("sheet %i: names every part and draws its face art", (_, sheet) => {
    const svg = renderSheetSvg(sheet);
    for (const p of sheet.placements) expect(svg).toMatch(new RegExp(`>${p.label}(<|: glue here<)`));
    expect(count(svg, /class="art"/g)).toBe(sum(sheet, (p) => p.art.length));
  });

  it("turns a rotated net 90 degrees into its slot, and gives the same text for the same sheet", () => {
    const rotated = sheets.find((s) => s.placements.some((p) => p.rotated))!;
    expect(renderSheetSvg(rotated)).toContain("rotate(90)");
    expect(renderSheetSvg(rotated, { heading: "x" })).toBe(renderSheetSvg(rotated, { heading: "x" }));
  });

  it("prints the heading and a 50 mm scale check", () => {
    const svg = renderSheetSvg(sheets[0]!, { heading: "Blob & friends" });
    expect(svg).toContain(">Blob &amp; friends<");
    expect(svg).toContain("50 mm");
  });
});
