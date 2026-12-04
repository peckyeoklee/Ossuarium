import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { Solid } from "../core/types";
import { MODEL_AREA, layoutCallouts, modelAnchors } from "./stage";
import type { LayoutInput } from "./stage";

const inputs = fc
  .integer({ min: 1, max: 8 })
  .chain((n) =>
    fc.array(fc.tuple(fc.integer({ min: 300, max: 700 }), fc.integer({ min: 20, max: 620 })), { minLength: n, maxLength: n }).map((pts) => pts.map(([x, y], i): LayoutInput => ({ id: `p${i}`, anchor: [x, y] }))),
  );

describe("layoutCallouts", () => {
  it("layout never overlaps", () => {
    fc.assert(
      fc.property(inputs, (items) => {
        const out = layoutCallouts(items);
        expect(out).not.toBeNull();
        expect(out!.length).toBe(items.length);
        for (const s of ["L", "R"] as const) {
          const ys = out!.filter((b) => b.side === s).map((b) => b.y).sort((a, b) => a - b);
          for (let i = 1; i < ys.length; i++) expect(ys[i]! - ys[i - 1]!).toBeGreaterThanOrEqual(150);
        }
      }),
    );
  });

  it("layout keeps sides and spacing", () => {
    fc.assert(
      fc.property(inputs, (items) => {
        const out = layoutCallouts(items)!;
        for (const b of out) {
          expect(b.y).toBeGreaterThanOrEqual(20);
          expect(b.y).toBeLessThanOrEqual(580);
        }
        for (const s of ["L", "R"] as const) expect(out.filter((b) => b.side === s).length).toBeLessThanOrEqual(4);
        const left = items.filter((i) => i.anchor[0] < 500).length;
        const right = items.filter((i) => i.anchor[0] > 500).length;
        if (left <= 4 && right <= 4) {
          for (const b of out) {
            const a = items.find((i) => i.id === b.id)!.anchor[0];
            if (a < 500) expect(b.side).toBe("L");
            if (a > 500) expect(b.side).toBe("R");
          }
        }
      }),
    );
  });

  it("is deterministic and ignores input order", () => {
    fc.assert(
      fc.property(inputs, (items) => {
        expect(layoutCallouts(items)).toEqual(layoutCallouts(items));
        expect(layoutCallouts([...items].reverse())).toEqual(layoutCallouts(items));
      }),
    );
  });

  it("returns null for more than 8 items", () => {
    const nine = Array.from({ length: 9 }, (_, i): LayoutInput => ({ id: `p${i}`, anchor: [400, 100 + i * 10] }));
    expect(layoutCallouts(nine)).toBeNull();
  });

  it("places an anchor's box at anchor.y - 24 when nothing is in the way", () => {
    expect(layoutCallouts([{ id: "a", anchor: [400, 200] }])).toEqual([{ id: "a", side: "L", y: 176 }]);
  });
});

const box = (partId: string, center: [number, number, number], size: [number, number, number], copy = 0): Solid => ({ partId, copy, center, size });

describe("modelAnchors", () => {
  const solids: Solid[] = [
    box("body", [0, 70, 0], [90, 140, 70]),
    box("head", [0, 175, 0], [80, 70, 64]),
    box("wing", [-130, 95, 0], [170, 110, 8]),
    box("wing", [130, 95, 0], [170, 110, 8], 1),
  ];
  for (const yaw of [0, 35]) {
    it(`returns one anchor per part inside the stage area (yaw ${yaw})`, () => {
      const a = modelAnchors(solids, { yaw });
      expect(Object.keys(a).sort()).toEqual(["body", "head", "wing"]);
      for (const [x, y] of Object.values(a)) {
        expect(x).toBeGreaterThanOrEqual(MODEL_AREA.x);
        expect(x).toBeLessThanOrEqual(MODEL_AREA.x + MODEL_AREA.w);
        expect(y).toBeGreaterThanOrEqual(MODEL_AREA.y);
        expect(y).toBeLessThanOrEqual(MODEL_AREA.y + MODEL_AREA.h);
      }
      expect(a["head"]![1]).toBeLessThan(a["body"]![1]);
    });
  }
  it("returns nothing for no solids", () => {
    expect(modelAnchors([])).toEqual({});
  });
});
