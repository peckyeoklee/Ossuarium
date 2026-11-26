import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  area,
  convexHull,
  cross,
  overlaps,
  segmentDistance,
  signedArea,
  sides,
  simplifyConvex,
  sub,
  vec,
  type Vec2,
} from "./index";

const rect = (x: number, y: number, w: number, h: number): Vec2[] => [
  vec(x, y),
  vec(x + w, y),
  vec(x + w, y + h),
  vec(x, y + h),
];

const pointArb = fc.record({ x: fc.integer({ min: -500, max: 500 }), y: fc.integer({ min: -500, max: 500 }) });

const isConvexPositive = (poly: Vec2[]) =>
  signedArea(poly) > 0 &&
  poly.every((p, i) => cross(sub(poly[(i + 1) % poly.length]!, p), sub(poly[(i + 2) % poly.length]!, p)) > 0);

const insideOrOn = (p: Vec2, poly: Vec2[]) => sides(poly).every(([a, b]) => cross(sub(b, a), sub(p, a)) >= -1e-9);

describe("area", () => {
  it("is w*h for a rectangle and half base*height for a triangle", () => {
    expect(area(rect(3, 4, 10, 5))).toBe(50);
    expect(area([vec(0, 0), vec(6, 0), vec(0, 4)])).toBe(12);
  });
});

describe("convexHull", () => {
  it("drops interior and collinear points of a square", () => {
    const hull = convexHull([vec(0, 0), vec(5, 0), vec(10, 0), vec(10, 10), vec(0, 10), vec(4, 6)]);
    expect(hull).toHaveLength(4);
    expect(area(hull)).toBe(100);
  });

  it("is convex, positively oriented and contains every input point", () => {
    fc.assert(
      fc.property(fc.array(pointArb, { minLength: 3, maxLength: 40 }), (points) => {
        const hull = convexHull(points);
        fc.pre(hull.length >= 3);
        expect(isConvexPositive(hull)).toBe(true);
        expect(points.every((p) => insideOrOn(p, hull))).toBe(true);
      }),
    );
  });
});

describe("overlaps", () => {
  it("is false for squares that share an edge or a corner", () => {
    expect(overlaps(rect(0, 0, 10, 10), rect(10, 0, 10, 10))).toBe(false);
    expect(overlaps(rect(0, 0, 10, 10), rect(10, 10, 10, 10))).toBe(false);
  });

  it("is true for squares that overlap, and for a polygon and itself", () => {
    expect(overlaps(rect(0, 0, 10, 10), rect(9, 9, 10, 10))).toBe(true);
    expect(overlaps(rect(0, 0, 10, 10), rect(0, 0, 10, 10))).toBe(true);
    expect(overlaps(rect(0, 0, 10, 10), rect(2, 2, 3, 3))).toBe(true);
  });

  it("is false for a triangle that only comes near a square's corner", () => {
    expect(overlaps(rect(0, 0, 10, 10), [vec(11, 5), vec(20, 5), vec(11, 12)])).toBe(false);
  });
});

describe("segmentDistance", () => {
  it("is 0 for crossing segments and the gap for parallel ones", () => {
    expect(segmentDistance(vec(0, 0), vec(10, 10), vec(0, 10), vec(10, 0))).toBe(0);
    expect(segmentDistance(vec(0, 0), vec(10, 0), vec(0, 3), vec(10, 3))).toBe(3);
  });

  it("measures from an endpoint to the nearest point of the other segment", () => {
    expect(segmentDistance(vec(0, 0), vec(10, 0), vec(13, 4), vec(20, 4))).toBe(5);
  });
});

describe("simplifyConvex", () => {
  it("keeps a polygon whose sides are all long enough", () => {
    expect(simplifyConvex(rect(0, 0, 30, 30), 25)).toHaveLength(4);
  });

  it("leaves no side shorter than the minimum while more than 3 corners remain", () => {
    const circle = Array.from({ length: 48 }, (_, i) => vec(40 * Math.cos((i / 48) * 2 * Math.PI), 40 * Math.sin((i / 48) * 2 * Math.PI)));
    const out = simplifyConvex(circle, 25);
    expect(out.length).toBeGreaterThan(3);
    expect(isConvexPositive(out)).toBe(true);
    expect(sides(out).every(([a, b]) => Math.hypot(b.x - a.x, b.y - a.y) >= 25)).toBe(true);
  });
});
