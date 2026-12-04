import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { GUTTER, PRINT_AREA, shelfPack, type Slot } from "./sheets";

const fitting = fc
  .tuple(fc.double({ min: 1, max: 190, noNaN: true }), fc.double({ min: 1, max: 277, noNaN: true }), fc.boolean())
  .map(([a, b, turn]) => (turn ? { w: b, h: a } : { w: a, h: b }));
const many = fc.array(fitting, { minLength: 1, maxLength: 30 });

const apart = (p: Slot, q: Slot) =>
  p.x + p.w + GUTTER <= q.x + 1e-9 ||
  q.x + q.w + GUTTER <= p.x + 1e-9 ||
  p.y + p.h + GUTTER <= q.y + 1e-9 ||
  q.y + q.h + GUTTER <= p.y + 1e-9;

describe("shelfPack", () => {
  it("places every net once, at its own size or turned 90 degrees", () => {
    fc.assert(
      fc.property(many, (sizes) => {
        const slots = shelfPack(sizes).flat();
        expect(slots.map((s) => s.index).sort((a, b) => a - b)).toEqual(sizes.map((_, i) => i));
        for (const s of slots) {
          const size = sizes[s.index]!;
          expect([s.w, s.h]).toEqual(s.rotated ? [size.h, size.w] : [size.w, size.h]);
        }
      }),
    );
  });

  it("keeps every net inside the printable area of its sheet", () => {
    fc.assert(
      fc.property(many, (sizes) => {
        for (const s of shelfPack(sizes).flat()) {
          expect(s.x).toBeGreaterThanOrEqual(PRINT_AREA.x);
          expect(s.y).toBeGreaterThanOrEqual(PRINT_AREA.y);
          expect(s.x + s.w).toBeLessThanOrEqual(PRINT_AREA.x + PRINT_AREA.w + 1e-9);
          expect(s.y + s.h).toBeLessThanOrEqual(PRINT_AREA.y + PRINT_AREA.h + 1e-9);
        }
      }),
    );
  });

  it("leaves at least a 5 mm gutter between any two nets on a sheet", () => {
    fc.assert(
      fc.property(many, (sizes) =>
        shelfPack(sizes).every((sheet) => sheet.every((p, i) => sheet.slice(i + 1).every((q) => apart(p, q)))),
      ),
    );
  });

  it("never claims fewer sheets than the total net area needs", () => {
    fc.assert(
      fc.property(many, (sizes) => {
        const total = sizes.reduce((s, b) => s + b.w * b.h, 0);
        return shelfPack(sizes).length >= Math.ceil(total / (PRINT_AREA.w * PRINT_AREA.h));
      }),
    );
  });

  it("fits four quarter-size nets on one sheet and starts a second for a fifth", () => {
    const quarter = { w: (PRINT_AREA.w - GUTTER) / 2, h: (PRINT_AREA.h - GUTTER) / 2 };
    expect(shelfPack([quarter, quarter, quarter, quarter])).toHaveLength(1);
    expect(shelfPack([quarter, quarter, quarter, quarter, quarter])).toHaveLength(2);
  });
});
