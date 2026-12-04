import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { attaches, closes, overlapFree } from "../checks";
import { convexHull, cross, signedArea, simplifyConvex, sub, vec, type Vec2 } from "../geometry";
import type { Net, NetSpec } from "../types";
import { buildNet } from "./index";

const size = fc.double({ min: 6, max: 200, noNaN: true });
const tabDepth = fc.constantFrom(12, 10, 8, 7, 6);

const outline = fc
  .array(fc.record({ x: fc.integer({ min: 0, max: 400 }), y: fc.integer({ min: 0, max: 400 }) }), {
    minLength: 3,
    maxLength: 60,
  })
  .map((ps) => convexHull(ps.map((p) => vec(p.x * 0.4, p.y * 0.4))))
  .filter((h) => h.length >= 3 && signedArea(h) > 50);

const specs: Record<NetSpec["shape"], fc.Arbitrary<NetSpec>> = {
  box: fc.record({ shape: fc.constant("box"), w: size, h: size, d: size }),
  pyramid: fc.record({ shape: fc.constant("pyramid"), base: size, height: size }),
  triprism: fc.record({ shape: fc.constant("triprism"), base: size, height: size, length: size }),
  hexprism: fc.record({ shape: fc.constant("hexprism"), width: size, depth: size, length: size, lying: fc.boolean() }),
  cutout: fc
    .tuple(outline, fc.constantFrom(25, 20, 15, 10, 6))
    .map(([o, min]) => ({ shape: "cutout" as const, outline: simplifyConvex(o, min) })),
};

const solid = { box: { edges: 12, faces: 6 }, pyramid: { edges: 8, faces: 5 }, triprism: { edges: 9, faces: 5 }, hexprism: { edges: 18, faces: 8 } };

const points = (net: Net): Vec2[] => [
  ...net.faces.flatMap((f) => f.poly),
  ...net.tabs.flatMap((t) => t.poly),
  ...net.edges.flatMap((e) => [e.a, e.b]),
];

const convexPositive = (poly: Vec2[]) =>
  signedArea(poly) > 0 &&
  poly.every((p, i) => cross(sub(poly[(i + 1) % poly.length]!, p), sub(poly[(i + 2) % poly.length]!, p)) > -1e-9);

describe.each(Object.keys(specs) as NetSpec["shape"][])("%s net", (shape) => {
  const arb = fc.tuple(specs[shape], tabDepth).map(([spec, depth]) => buildNet("p", spec, depth, 1));

  it("closes: every 3D edge is one fold or two cuts with exactly one tab", () => {
    fc.assert(fc.property(arb, (net) => closes(net)));
  });

  it("has no overlapping faces or tabs", () => {
    fc.assert(fc.property(arb, (net) => overlapFree(net)));
  });

  it("starts at 0,0 and its bbox contains every point", () => {
    fc.assert(
      fc.property(arb, (net) => {
        const ps = points(net);
        expect(Math.min(...ps.map((p) => p.x))).toBeCloseTo(0, 9);
        expect(Math.min(...ps.map((p) => p.y))).toBeCloseTo(0, 9);
        expect(ps.every((p) => p.x <= net.bbox.w + 1e-9 && p.y <= net.bbox.h + 1e-9)).toBe(true);
      }),
    );
  });

  it("marks exactly one front face, attaches by a face or tab, and keeps every piece convex", () => {
    fc.assert(
      fc.property(arb, (net) => {
        expect(net.faces.filter((f) => f.front)).toHaveLength(1);
        expect(attaches(net)).toBe(true);
        expect([...net.faces.map((f) => f.poly), ...net.tabs.map((t) => t.poly)].every(convexPositive)).toBe(true);
      }),
    );
  });

  if (shape !== "cutout") {
    const { edges, faces } = solid[shape];
    it(`has ${faces} faces and ${edges - faces + 1} tabs, one per cut 3D edge`, () => {
      fc.assert(
        fc.property(arb, (net) => {
          expect(net.faces).toHaveLength(faces);
          expect(net.tabs).toHaveLength(edges - (faces - 1));
          expect(new Set(net.tabs.map((t) => t.label)).size).toBe(net.tabs.length);
        }),
      );
    });
  }
});

describe("box net", () => {
  it("lays out a 40 x 60 x 30 box as a cross with side and end tabs", () => {
    const net = buildNet("p", { shape: "box", w: 40, h: 60, d: 30 }, 10, 1);
    expect(net.bbox.w).toBeCloseTo(30 + 40 + 30 + 2 * 10);
    expect(net.bbox.h).toBeCloseTo(30 + 60 + 30 + 60 + 10);
  });
});

describe("cutout net", () => {
  it("puts its single base tab on the bottom side and attaches by it", () => {
    const square = [vec(0, 0), vec(50, 0), vec(50, 50), vec(0, 50)];
    const net = buildNet("p", { shape: "cutout", outline: square }, 10, 1);
    expect(net.tabs).toHaveLength(1);
    expect(net.attach.join).toBe(net.tabs[0]!.join);
    expect(net.bbox).toEqual({ w: 50, h: 60 });
    expect(net.tabs[0]!.poly.every((p) => p.y >= 50 - 1e-9)).toBe(true);
  });
});
