import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { readDrawing } from "./adapter";
import { toCoreParts, toParts } from "./reading";

/** One root, every parent a part, no loop: the shape core's checkTree asks of a reading. */
function checkTree(parts: readonly { id: string; parent: string | null }[]): void {
  const byId = new Map(parts.map((p) => [p.id, p]));
  if (byId.size !== parts.length) throw new Error("ids are not unique");
  if (parts.length > 0 && parts.filter((p) => p.parent === null).length !== 1) throw new Error("not exactly one root");
  for (const p of parts) {
    const seen = new Set<string>();
    for (let at: string | null = p.id; at !== null; at = byId.get(at)?.parent ?? null) {
      if (!byId.has(at)) throw new Error(`parent ${at} is not a part`);
      if (seen.has(at)) throw new Error("loop");
      seen.add(at);
    }
  }
}
import { vec, type Vec2 } from "./geometry";
import type { Drawing, Stroke, Tool } from "./types";

const W = 600;
const H = 800;
const LIFT = 0.006 * Math.hypot(W, H);

const drawing = (...strokes: Stroke[]): Drawing => ({ width: W, height: H, strokes });
const outline = (tool: Tool, points: Vec2[]): Stroke => ({ tool, points: [...points, points[0]!] });
const rect = (tool: Tool, x: number, y: number, w: number, h: number) =>
  outline(tool, [vec(x, y), vec(x + w, y), vec(x + w, y + h), vec(x, y + h)]);
const ellipse = (tool: Tool, cx: number, cy: number, rx: number, ry: number) =>
  outline(tool, Array.from({ length: 32 }, (_, i) => vec(cx + rx * Math.cos((i * Math.PI) / 16), cy + ry * Math.sin((i * Math.PI) / 16))));
const line = (tool: Tool, a: Vec2, b: Vec2): Stroke => ({ tool, points: [a, b] });
const partsOf = (d: Drawing) => readDrawing(d).parts;
const byId = (d: Drawing) => new Map(partsOf(d).map((p) => [p.id, p]));

describe("grouping", () => {
  it("joins a stroke that starts where the last one stopped, and keeps strokes that do not touch apart however close", () => {
    const lifted = partsOf(drawing(line("horn", vec(100, 100), vec(100, 200)), line("horn", vec(100 + LIFT, 200), vec(160, 120))));
    expect(lifted.map((p) => p.id)).toEqual(["horn-1"]);
    const close = partsOf(drawing(line("leg", vec(100, 100), vec(100, 200)), line("leg", vec(112, 100), vec(112, 200))));
    expect(close.map((p) => p.id)).toEqual(["leg-1", "leg-2"]);
  });

  it("keeps two overlapping outlines of one crayon as two parts, and joins a scribble that colours one in", () => {
    const crossing = partsOf(drawing(rect("leg", 100, 100, 30, 100), rect("leg", 120, 95, 30, 100)));
    expect(crossing).toHaveLength(2);
    const zigzag: Stroke = { tool: "body", points: [vec(120, 120), vec(280, 140), vec(120, 200), vec(280, 260), vec(130, 380)] };
    expect(partsOf(drawing(rect("body", 100, 100, 200, 300), zigzag))).toHaveLength(1);
  });

  it("never joins strokes drawn with different crayons", () => {
    const parts = partsOf(drawing(rect("body", 200, 300, 200, 300), rect("head", 200, 150, 200, 150)));
    expect(parts.map((p) => p.category)).toEqual(["body", "head"]);
  });

  it("numbers parts of one crayon from left to right with readable labels", () => {
    const parts = partsOf(drawing(rect("horn", 400, 50, 40, 60), rect("horn", 100, 50, 40, 60), rect("body", 100, 200, 300, 400)));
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

  it("reads a long bar, or a short side under 3% of the drawn monster's size, as thin", () => {
    const parts = byId(drawing(rect("body", 100, 100, 400, 600), rect("tail", 100, 720, 300, 60), rect("arm", 420, 720, 50, 15)));
    expect(parts.get("tail-1")!.attrs.hint).toBe("thin");
    expect(parts.get("arm-1")!.attrs.hint).toBe("thin");
  });

  it("reads a part drawn on a slant by its own long axis, not the page's", () => {
    const slant = outline("arm", [vec(100, 300), vec(171, 229), vec(192, 250), vec(121, 321)]);
    const [arm] = partsOf(drawing(slant));
    expect(arm!.attrs.hint).toBe("blocky");
    expect(arm!.place.region.turn).toBeCloseTo((3 * Math.PI) / 4, 1);
  });

  it("is unsure, under 0.6, about a shape that sits next to the pointy/round boundary", () => {
    const a = 61.6;
    const cut = outline("head", [vec(a, 0), vec(100, 0), vec(100, 100 - a), vec(100 - a, 100), vec(0, 100), vec(0, a)]);
    const [head] = partsOf(drawing(cut));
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

describe("placement", () => {
  const monster = drawing(
    rect("body", 200, 300, 200, 300),
    rect("head", 220, 150, 160, 140),
    rect("eye", 260, 180, 40, 40),
    rect("horn", 240, 90, 30, 50),
    rect("arm", 100, 350, 90, 30),
    rect("arm", 410, 350, 90, 30),
    rect("leg", 220, 610, 50, 80),
  );

  it("reads a monster with its head above an upright body as looking at you", () => {
    expect(readDrawing(monster).frame.view).toEqual({ value: "front", told: "seen", confidence: 0.8 });
  });

  it("reads a long body with the head off one end as walking sideways, and asks when it cannot tell", () => {
    const walking = drawing(rect("body", 150, 300, 300, 100), rect("head", 450, 250, 80, 80), rect("leg", 170, 400, 30, 80));
    expect(readDrawing(walking).frame.view).toEqual({ value: "side", told: "seen", confidence: 0.8 });
    expect(readDrawing(drawing(rect("body", 100, 100, 200, 150))).frame.view.confidence).toBeLessThan(0.6);
  });

  it("hangs each part from the part drawn around it, else the nearest part of the crayon it sits on, else the body", () => {
    const parents = Object.fromEntries(partsOf(monster).map((p) => [p.id, p.place.parent.value]));
    expect(parents).toEqual({ "body-1": null, "head-1": "body-1", "eye-1": "head-1", "horn-1": "head-1", "arm-1": "body-1", "arm-2": "body-1", "leg-1": "body-1" });
  });

  it("puts each part on its category's default side, and arms on the side they were drawn", () => {
    const sides = Object.fromEntries(partsOf(monster).map((p) => [p.id, p.place.side.value]));
    expect(sides).toMatchObject({ "head-1": "top", "eye-1": "front", "horn-1": "top", "arm-1": "left", "arm-2": "right", "leg-1": "bottom" });
  });

  it("gives each part its box as a share of the canvas with its long axis, one copy, and pairs mirror twins", () => {
    const parts = byId(monster);
    const leg = parts.get("leg-1")!;
    expect(leg.place.region).toEqual({ x: 220 / W, y: 610 / H, w: 50 / W, h: 80 / H, turn: Math.PI / 2 });
    expect(leg.place.copies.value).toEqual({ n: 1, mirror: false });
    expect(leg.place.twin).toBeNull();
    expect([parts.get("arm-1")!.place.twin, parts.get("arm-2")!.place.twin]).toEqual(["arm-2", "arm-1"]);
  });

  it("in a side view, pairs a near and a far leg drawn on top of each other, and doubles a leg drawn once", () => {
    const dog = byId(
      drawing(rect("body", 150, 300, 300, 100), rect("head", 450, 250, 80, 80), rect("leg", 170, 400, 30, 80), rect("leg", 190, 398, 28, 76), rect("leg", 400, 400, 30, 80)),
    );
    expect(dog.get("leg-1")!.place.twin).toBe("leg-2");
    expect(dog.get("leg-3")!.place).toMatchObject({ twin: null, copies: { value: { n: 2, mirror: true }, told: "assumed" } });
  });

  it("roots a drawing with no body at its biggest part", () => {
    const read = partsOf(drawing(rect("wing", 0, 0, 300, 300), rect("horn", 400, 400, 40, 40)));
    expect(Object.fromEntries(read.map((p) => [p.id, p.place.parent.value]))).toEqual({ "wing-1": null, "horn-1": "wing-1" });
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
        expect(readDrawing(d)).toEqual(readDrawing(structuredClone(d)));
      }),
    );
  });

  it("reads every drawing as one tree whose sides and view are the pack's own, asking about nothing new", () => {
    fc.assert(
      fc.property(drawingArb, (d) => {
        const read = readDrawing(d);
        expect(() => checkTree(toCoreParts(read.parts))).not.toThrow();
        for (const p of toParts(read.parts)) expect(p.needsConfirmation).toBe(p.confidence < 0.6);
      }),
    );
  });

  it("keeps ids and shape hints when every stroke is moved by the same amount", () => {
    fc.assert(
      fc.property(drawingArb, shift, (d, t) => {
        const moved = { ...d, strokes: d.strokes.map((s) => ({ ...s, points: s.points.map((p) => vec(p.x + t.x, p.y + t.y)) })) };
        const summary = (x: Drawing) => partsOf(x).map((p) => [p.id, p.attrs.hint, p.confidence]);
        expect(summary(moved)).toEqual(summary(d));
      }),
    );
  });
});
