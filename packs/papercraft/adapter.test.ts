import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { readDrawing, strokeAdapter } from "./adapter";
import { vec, type Vec2 } from "./geometry";
import type { Drawing, Stroke, Tool } from "./types";

const W = 600;
const H = 800;
const GAP = 0.04 * Math.hypot(W, H);

const drawing = (...strokes: Stroke[]): Drawing => ({ width: W, height: H, strokes });
const outline = (tool: Tool, points: Vec2[]): Stroke => ({ tool, points: [...points, points[0]!] });
const rect = (tool: Tool, x: number, y: number, w: number, h: number) =>
  outline(tool, [vec(x, y), vec(x + w, y), vec(x + w, y + h), vec(x, y + h)]);
const ellipse = (tool: Tool, cx: number, cy: number, rx: number, ry: number) =>
  outline(tool, Array.from({ length: 32 }, (_, i) => vec(cx + rx * Math.cos((i * Math.PI) / 16), cy + ry * Math.sin((i * Math.PI) / 16))));
const line = (tool: Tool, a: Vec2, b: Vec2): Stroke => ({ tool, points: [a, b] });
const byId = (d: Drawing) => new Map(readDrawing(d).map((p) => [p.id, p]));

describe("grouping", () => {
  it("joins same-crayon strokes within 4% of the canvas diagonal and splits ones further apart", () => {
    const near = readDrawing(drawing(line("horn", vec(100, 100), vec(100, 200)), line("horn", vec(100 + GAP, 100), vec(100 + GAP, 200))));
    expect(near.map((p) => p.id)).toEqual(["horn-1"]);
    const far = readDrawing(drawing(line("horn", vec(100, 100), vec(100, 200)), line("horn", vec(101 + GAP, 100), vec(101 + GAP, 200))));
    expect(far.map((p) => p.id)).toEqual(["horn-1", "horn-2"]);
  });

  it("joins strokes whose segments cross even when their points are far apart", () => {
    const parts = readDrawing(drawing(line("arm", vec(0, 0), vec(400, 400)), line("arm", vec(0, 400), vec(400, 0))));
    expect(parts).toHaveLength(1);
  });

  it("never joins strokes drawn with different crayons", () => {
    const parts = readDrawing(drawing(rect("body", 200, 300, 200, 300), rect("head", 200, 150, 200, 150)));
    expect(parts.map((p) => p.category)).toEqual(["body", "head"]);
  });

  it("numbers parts of one crayon from left to right with readable labels", () => {
    const parts = readDrawing(drawing(rect("horn", 400, 50, 40, 60), rect("horn", 100, 50, 40, 60), rect("body", 100, 200, 300, 400)));
    expect(parts.map((p) => [p.id, p.label, p.attrs.box.x])).toEqual([
      ["body-1", "Body", 100],
      ["horn-1", "Horn 1", 100],
      ["horn-2", "Horn 2", 400],
    ]);
  });
});

describe("shape hint", () => {
  it("reads a rectangle as blocky, an ellipse as round and a triangle as pointy, all confidently", () => {
    const parts = byId(
      drawing(
        rect("body", 100, 300, 200, 300),
        ellipse("head", 400, 150, 80, 60),
        outline("horn", [vec(50, 50), vec(150, 50), vec(100, 200)]),
      ),
    );
    expect([parts.get("body-1")!.attrs.hint, parts.get("head-1")!.attrs.hint, parts.get("horn-1")!.attrs.hint]).toEqual([
      "blocky",
      "round",
      "pointy",
    ]);
    for (const p of parts.values()) expect(p.confidence).toBeGreaterThanOrEqual(0.6);
  });

  it("reads a long bar, or a short side under 3% of the diagonal, as thin", () => {
    const parts = byId(drawing(rect("tail", 100, 100, 300, 40), rect("arm", 100, 300, 75, 25)));
    expect(parts.get("tail-1")!.attrs.hint).toBe("thin");
    expect(parts.get("arm-1")!.attrs.hint).toBe("thin");
  });

  it("is unsure, under 0.6, about a shape that sits next to the pointy/round boundary", () => {
    const a = 61.6;
    const cut = outline("head", [vec(a, 0), vec(100, 0), vec(100, 100 - a), vec(100 - a, 100), vec(0, 100), vec(0, a)]);
    const [head] = readDrawing(drawing(cut));
    expect(head!.attrs.hint).toBe("round");
    expect(head!.confidence).toBeLessThan(0.6);
    expect(head!.confidence).toBeGreaterThanOrEqual(0.3);
  });
});

describe("face art", () => {
  it("puts a pen stroke on the smallest part whose box holds it, relative to that box", () => {
    const parts = byId(
      drawing(rect("body", 100, 100, 400, 600), rect("eye", 200, 200, 100, 100), line("pen", vec(225, 250), vec(275, 250))),
    );
    expect(parts.get("eye-1")!.attrs.art).toEqual([[vec(0.25, 0.5), vec(0.75, 0.5)]]);
    expect(parts.get("body-1")!.attrs.art).toEqual([]);
  });

  it("puts a pen stroke outside every part on the body", () => {
    const parts = byId(drawing(rect("body", 100, 100, 200, 200), line("pen", vec(500, 700), vec(550, 700))));
    expect(parts.get("body-1")!.attrs.art).toHaveLength(1);
  });
});

describe("scale", () => {
  it("stores the body's drawn height on every part", () => {
    const parts = readDrawing(drawing(rect("body", 100, 200, 200, 360), rect("horn", 100, 100, 40, 60)));
    expect(parts.map((p) => p.attrs.bodyHeightPx)).toEqual([360, 360]);
  });
});

const TOOLS: Tool[] = ["body", "head", "horn", "eye", "arm", "leg", "wing", "tail", "pen"];
const point = fc.record({ x: fc.integer({ min: 0, max: W }), y: fc.integer({ min: 0, max: H }) });
const stroke = fc.record({ tool: fc.constantFrom(...TOOLS), points: fc.array(point, { minLength: 1, maxLength: 8 }) });
const drawingArb = fc.array(stroke, { minLength: 1, maxLength: 12 }).map((strokes) => drawing(...strokes));
const shift = fc.record({ x: fc.integer({ min: -300, max: 300 }), y: fc.integer({ min: -300, max: 300 }) });

describe("adapter properties", () => {
  it("gives the same parts for the same drawing", async () => {
    await fc.assert(
      fc.asyncProperty(drawingArb, async (d) => {
        expect(await strokeAdapter.dissect(d)).toEqual(await strokeAdapter.dissect(structuredClone(d)));
      }),
    );
  });

  it("keeps ids and shape hints when every stroke is moved by the same amount", () => {
    fc.assert(
      fc.property(drawingArb, shift, (d, t) => {
        const moved = { ...d, strokes: d.strokes.map((s) => ({ ...s, points: s.points.map((p) => vec(p.x + t.x, p.y + t.y)) })) };
        const summary = (x: Drawing) => readDrawing(x).map((p) => [p.id, p.attrs.hint, p.confidence]);
        expect(summary(moved)).toEqual(summary(d));
      }),
    );
  });
});
