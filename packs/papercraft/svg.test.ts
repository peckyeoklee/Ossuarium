import { describe, expect, it } from "vitest";
import type { Option, PartResult } from "../../core/types";
import { readDrawing } from "./adapter";
import { buildPaper } from "./build";
import { makeOption } from "./options";
import { toParts } from "./reading";
import { drawings } from "./samples/drawings";
import { cutLine, renderSheetSvg } from "./svg";
import { layoutSheets, type Sheet } from "./build";

const count = (svg: string, pattern: RegExp) => svg.match(pattern)?.length ?? 0;
const sum = (sheet: Sheet, f: (p: Sheet["placements"][number]) => number) => sheet.placements.reduce((s, p) => s + f(p), 0);

/** Every part made from card, as the engine chooses when nothing is above the age band and maxMakes is unset. */
function allMade(id: string) {
  const d = drawings.find((x) => x.id === id)!;
  const read = readDrawing(d.drawing);
  const parts = toParts(read.parts);
  const results: PartResult[] = parts.map((p) => {
    const raw = makeOption(p.category, p.attrs.hint);
    const option: Option = { id: raw.id, partId: p.id, kind: "recipe", tier: raw.tier, skill: raw.skill, cost: 45 };
    return { partId: p.id, status: "chosen", option, excluded: [] };
  });
  return buildPaper(read.frame, parts, { parts: results }, 5, d.heightMm);
}

const sheets = drawings.flatMap((d) => layoutSheets(allMade(d.id)));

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
    // a flat cut-out with a drawn outline is cut along that outline (one polyline) instead of its hull's edges
    const outlined = (p: Sheet["placements"][number]) => p.cut !== undefined;
    const cuts = sum(sheet, (p) => (outlined(p) ? p.net.tabs.length : p.net.edges.filter((e) => e.kind === "cut").length));
    const glueFaces = sum(sheet, (p) => (p.category !== "body" && p.net.faces.some((f) => f.id === p.net.attach.join) ? 1 : 0));
    expect(count(svg, /<line class="fold"/g)).toBe(folds + tabs);
    expect(count(svg, /<line class="cut"/g)).toBe(cuts - tabs + 3 * tabs + 1);
    expect(count(svg, /<polyline class="cut"/g)).toBe(sum(sheet, (p) => (outlined(p) ? 1 : 0)));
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

  it("cuts a dented cut-out (a bat wing) along its drawn outline, joined to the ends of its tab", () => {
    const wing = sheets.flatMap((s) => s.placements).find((p) => p.category === "wing" && p.cut)!;
    expect(wing).toBeDefined();
    const front = wing.net.faces.find((f) => f.front)!;
    const line = cutLine(wing, front)!;
    const base = wing.net.edges.find((e) => wing.net.tabs.some((t) => [t.poly[0], t.poly[1]].some((q) => Math.hypot(q!.x - e.a.x, q!.y - e.a.y) < 1e-6)))!;
    expect([line[0], line[line.length - 1]]).toEqual(expect.arrayContaining([base.a, base.b]));
    // the scallops: some point of the cut line sits well inside the face's convex hull
    const toEdge = (q: { x: number; y: number }) =>
      Math.min(
        ...front.poly.map((a, i) => {
          const b = front.poly[(i + 1) % front.poly.length]!;
          const [dx, dy] = [b.x - a.x, b.y - a.y];
          const t = Math.max(0, Math.min(1, ((q.x - a.x) * dx + (q.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
          return Math.hypot(q.x - a.x - t * dx, q.y - a.y - t * dy);
        }),
      );
    expect(Math.max(...line.map(toEdge))).toBeGreaterThan(3);
  });

  it("prints the heading and a 50 mm scale check", () => {
    const svg = renderSheetSvg(sheets[0]!, { heading: "Blob & friends" });
    expect(svg).toContain(">Blob &amp; friends<");
    expect(svg).toContain("50 mm");
  });
});
