import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { part } from "./conformance/__fixtures__/mini-pack";
import { buildModel } from "./model";
import { measure } from "./pack";
import { ANCHORS, PRIMITIVES, primitiveArea, primitiveMesh, primitiveVolume } from "./shapes";
import type { Anchor, Part, Shape, Solid } from "./types";

// Parent: a 4×2×6 box at the origin; heightMm equal to the model's height in units keeps 1 mm per unit when the
// child sits on a side (the vertical extent stays the parent's 2 units).
const parent: Shape = { w: 4, h: 2, d: 6 };
const child = (extra: Partial<Shape>): Shape => ({ w: 1, h: 1, d: 1, ...extra });
const tree = (kid: Shape, copies = 1): Part[] => [{ ...part("p"), shape: parent }, { ...part("c", "p", 1, copies), shape: kid }];
const solids = (parts: Part[], heightMm = 2) => buildModel(parts, {}, { heightMm }).solids;
const of = (s: Solid[], id: string) => s.filter((x) => x.partId === id);

describe("anchored placement", () => {
  // the parent spans x -2..2, y 0..2, z -3..3 (mm, 1 mm per unit)
  const cases: [Anchor, [number, number, number]][] = [
    ["top", [0, 2.5, 0]],
    ["bottom", [0, -0.5, 0]],
    ["left", [-2.5, 1, 0]],
    ["right", [2.5, 1, 0]],
    ["front", [0, 1, 3.5]],
    ["back", [0, 1, -3.5]],
  ];
  for (const [anchor, centre] of cases) {
    it(`anchor-${anchor}-sits-flush-on-its-face`, () => {
      const heightMm = anchor === "top" || anchor === "bottom" ? 3 : 2;
      const s = solids(tree(child({ anchor })), heightMm);
      const c = of(s, "c")[0]!;
      const p = of(s, "p")[0]!;
      // a bottom child hangs below the root, so the model is lifted to stand on y = 0
      const lift = anchor === "bottom" ? 1 : 0;
      expect(c.center).toEqual([centre[0], centre[1] + lift, centre[2]].map((v) => v + 0));
      const f = ANCHORS[anchor];
      expect(Math.abs(c.center[f.axis] - p.center[f.axis])).toBeCloseTo((p.size[f.axis] + c.size[f.axis]) / 2);
    });
  }

  it("default-top-keeps-the-row-layout", () => {
    const parts: Part[] = [part("a"), part("b", "a"), part("c", "a", 1, 2)];
    const m = buildModel(parts, { thing: { w: 2, h: 1, d: 1 } }, { heightMm: 2 });
    expect(m.solids.map((s) => s.center)).toEqual([
      [0, 0.5, 0],
      [-1, 1.5, 0],
      [1, 1.5, -0.5],
      [1, 1.5, 0.5],
    ]);
    expect(m.solids.every((s) => s.kind === undefined && s.axis === undefined && s.outline === undefined)).toBe(true);
  });

  it("at-positions-and-clamps-within-the-face", () => {
    // front face in-plane: u = x (half 2), v = y (half 1); a 1×1 child fits with room 1.5 and 0.5
    const c = (at: [number, number]) => of(solids(tree(child({ anchor: "front", at }))), "c")[0]!.center;
    expect(c([0.5, 0])).toEqual([1, 1, 3.5]);
    expect(c([1, 1])).toEqual([1.5, 1.5, 3.5]);
    expect(c([-1, -1])).toEqual([-1.5, 0.5, 3.5]);
    // larger than the face along v: it keeps covering the face (top edge flush at at[1] = -1)
    const tall = of(solids(tree(child({ anchor: "back", h: 4, at: [0, -1] })), 4), "c")[0]!;
    expect(tall.center[1] + tall.size[1] / 2).toBeCloseTo(of(solids(tree(child({ anchor: "back", h: 4, at: [0, -1] })), 4), "p")[0]!.center[1] + 1);
  });

  it("side-siblings-line-up-along-the-face", () => {
    const parts: Part[] = [{ ...part("p"), shape: parent }, { ...part("a", "p"), shape: child({ anchor: "left" }) }, { ...part("b", "p"), shape: child({ anchor: "left" }) }];
    const s = solids(parts);
    expect(of(s, "a")[0]!.center).toEqual([-2.5, 1, -0.5]);
    expect(of(s, "b")[0]!.center).toEqual([-2.5, 1, 0.5]);
  });

  it("mirror-copies-alternate-faces", () => {
    const outline: [number, number][] = [[1, 0], [0, 0.5], [1, 1]];
    const s = of(solids(tree(child({ anchor: "left", mirror: true, kind: "cutout", outline }), 4)), "c");
    expect(s.map((x) => x.center)).toEqual([
      [-2.5, 1, -0.5],
      [2.5, 1, -0.5],
      [-2.5, 1, 0.5],
      [2.5, 1, 0.5],
    ]);
    expect(s[0]!.outline).toEqual(outline);
    expect(s[1]!.outline).toEqual([[0, 0], [1, 0.5], [0, 1]]);
    const front = of(solids(tree(child({ anchor: "front", mirror: true }), 2)), "c");
    expect(front.map((x) => x.center[2])).toEqual([3.5, -3.5]);
  });

  it("mirror-siblings-alternate-faces", () => {
    const wing = child({ anchor: "left", mirror: true, at: [0, 0.5] });
    const parts: Part[] = [{ ...part("p"), shape: parent }, { ...part("w1", "p"), shape: wing }, { ...part("w2", "p"), shape: wing }];
    const s = solids(parts);
    expect(of(s, "w1")[0]!.center).toEqual([-2.5, 1.5, 0]);
    expect(of(s, "w2")[0]!.center).toEqual([2.5, 1.5, 0]);
  });

  it("side-copies-line-up-without-mirror", () => {
    expect(of(solids(tree(child({ anchor: "right" }), 2)), "c").map((x) => x.center)).toEqual([
      [2.5, 1, -0.5],
      [2.5, 1, 0.5],
    ]);
  });

  it("bottom-anchor-scales-the-whole-height-and-stands-on-zero", () => {
    const m = buildModel(tree(child({ anchor: "bottom", h: 2 })), {}, { heightMm: 400 });
    const lo = Math.min(...m.solids.map((s) => s.center[1] - s.size[1] / 2));
    const hi = Math.max(...m.solids.map((s) => s.center[1] + s.size[1] / 2));
    expect(lo).toBeCloseTo(0);
    expect(hi - lo).toBeCloseTo(400);
    expect(m.mmPerUnit).toBeCloseTo(100);
  });

  it("glued-face-goes-opposite", () => {
    // a cape on the back of p; a cuff anchored "front" of the cape would be inside p, so it goes on the cape's back
    const parts: Part[] = [{ ...part("p"), shape: parent }, { ...part("cape", "p"), shape: { w: 4, h: 2, d: 0.2, anchor: "back" } }, { ...part("cuff", "cape"), shape: child({ anchor: "front" }) }];
    const s = solids(parts);
    expect(of(s, "cape")[0]!.center[2]).toBeCloseTo(-3.1);
    expect(of(s, "cuff")[0]!.center[2]).toBeCloseTo(-3.7);
  });

  it("solid-copies-primitive-fields", () => {
    const s = of(solids(tree(child({ kind: "cone", axis: "x" }))), "c")[0]!;
    expect(s).toMatchObject({ kind: "cone", axis: "x" });
  });
});

describe("primitive measure", () => {
  const solid = (kind: Solid["kind"], size: [number, number, number], extra: Partial<Solid> = {}): Solid => ({ partId: "x", copy: 0, center: [0, 0, 0], size, kind, ...extra });
  const r = 1;
  const L = 3;

  it("measure-box-is-the-six-faces", () => {
    expect(measure(solid(undefined, [2, 3, 4]), "area")).toBe(52);
    expect(measure(solid("box", [2, 3, 4]), "volume")).toBe(24);
  });
  it("measure-cylinder", () => {
    expect(measure(solid("cylinder", [2 * r, L, 2 * r]), "area")).toBeCloseTo(2 * Math.PI * r * r + 2 * Math.PI * r * L, 9);
    expect(measure(solid("cylinder", [2 * r, L, 2 * r]), "volume")).toBeCloseTo(Math.PI * r * r * L, 9);
    // along x: the length is w
    expect(measure(solid("cylinder", [L, 2 * r, 2 * r], { axis: "x" }), "area")).toBeCloseTo(2 * Math.PI * r * r + 2 * Math.PI * r * L, 9);
  });
  it("measure-cone", () => {
    expect(measure(solid("cone", [2 * r, L, 2 * r]), "area")).toBeCloseTo(Math.PI * r * (r + Math.hypot(r, L)), 3);
    expect(measure(solid("cone", [2 * r, L, 2 * r]), "volume")).toBeCloseTo((Math.PI * r * r * L) / 3, 9);
  });
  it("measure-sphere", () => {
    expect(measure(solid("sphere", [2, 2, 2]), "area")).toBeCloseTo(4 * Math.PI, 9);
    expect(measure(solid("sphere", [2, 2, 2]), "volume")).toBeCloseTo((4 / 3) * Math.PI, 9);
  });
  it("measure-wedge", () => {
    // legs 3 (y, the axis) and 4 (x), extruded 2 along z: two triangles of 6, walls 2×(3 + 4 + 5)
    expect(measure(solid("wedge", [4, 3, 2]), "area")).toBeCloseTo(36, 9);
    expect(measure(solid("wedge", [4, 3, 2]), "volume")).toBeCloseTo(12, 9);
  });
  it("measure-pyramid", () => {
    // square base 6, height 4: slant height 5, four triangles of 15
    expect(measure(solid("pyramid", [6, 4, 6]), "area")).toBeCloseTo(36 + 60, 9);
    expect(measure(solid("pyramid", [6, 4, 6]), "volume")).toBeCloseTo(48, 9);
  });
  it("measure-cutout", () => {
    const square: [number, number][] = [[0, 0], [1, 0], [1, 1], [0, 1]];
    expect(measure(solid("cutout", [2, 3, 0.5], { outline: square }), "area")).toBeCloseTo(primitiveArea({ size: [2, 3, 0.5] }), 9);
    const triangle: [number, number][] = [[0, 0], [1, 0], [0, 1]];
    // area 3 each side, walls (2 + 3 + √13) × 0.5
    expect(measure(solid("cutout", [2, 3, 0.5], { outline: triangle }), "area")).toBeCloseTo(6 + (5 + Math.sqrt(13)) * 0.5, 9);
    expect(measure(solid("cutout", [2, 3, 0.5], { outline: triangle }), "volume")).toBeCloseTo(1.5, 9);
    // invalid outlines (too few points, out of range, no area) fall back to the box
    for (const outline of [[[0, 0], [1, 1]], [[0, 0], [2, 0], [0, 1]], [[0, 0], [0.5, 0.5], [1, 1]]] as [number, number][][]) {
      expect(primitiveVolume({ size: [2, 3, 0.5], kind: "cutout", outline })).toBe(3);
    }
  });

  it("measure-and-mesh-within-box", () => {
    const pos = fc.double({ min: 0.01, max: 50, noNaN: true });
    const unit = fc.double({ min: 0, max: 1, noNaN: true });
    fc.assert(
      fc.property(
        fc.constantFrom(...PRIMITIVES),
        fc.constantFrom("x" as const, "y" as const, "z" as const),
        fc.tuple(pos, pos, pos),
        fc.tuple(fc.double({ min: -100, max: 100, noNaN: true }), fc.double({ min: -100, max: 100, noNaN: true }), fc.double({ min: -100, max: 100, noNaN: true })),
        fc.array(fc.tuple(unit, unit), { minLength: 3, maxLength: 16 }),
        (kind, axis, size, center, outline) => {
          const s: Solid = { partId: "x", copy: 0, center, size, kind, axis, outline };
          for (const per of ["area", "volume"] as const) {
            const v = measure(s, per);
            expect(v).toBeGreaterThan(0);
            expect(v).toBeLessThanOrEqual(measure({ ...s, kind: "box" }, per) * (1 + 1e-9));
          }
          for (const v of primitiveMesh(s).vertices) for (let i = 0; i < 3; i++) expect(Math.abs(v[i]! - center[i]!)).toBeLessThanOrEqual(size[i]! / 2 + 1e-9 * (1 + Math.abs(center[i]!)));
        },
      ),
    );
  });
});
