import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  area,
  convexHull,
  cross,
  overlaps,
  segmentDistance,
  separation,
  signedArea,
  slide,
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

describe("separation", () => {
  it("is the shortest move that brings the first shape to touch the second", () => {
    expect(separation(rect(0, 0, 10, 10), rect(13, 2, 10, 10))).toEqual(vec(3, 0));
    const corner = separation(rect(0, 0, 10, 10), rect(13, 14, 10, 10));
    expect(corner.x).toBeCloseTo(3, 9);
    expect(corner.y).toBeCloseTo(4, 9);
  });

  it("is zero for shapes that overlap, and moving by it leaves them touching but not overlapping", () => {
    expect(separation(rect(0, 0, 10, 10), rect(5, 5, 10, 10))).toEqual(vec(0, 0));
    const hulls = fc.array(pointArb, { minLength: 3, maxLength: 12 }).map((ps) => convexHull(ps)).filter((h) => h.length >= 3 && area(h) > 1);
    fc.assert(
      fc.property(hulls, hulls, (a, b) => {
        fc.pre(!overlaps(a, b));
        const d = separation(a, b);
        const moved = a.map((p) => vec(p.x + d.x, p.y + d.y));
        expect(overlaps(moved, b)).toBe(false);
        expect(separation(moved, b).x).toBeCloseTo(0, 6);
        expect(separation(moved, b).y).toBeCloseTo(0, 6);
      }),
    );
  });
});

describe("slide", () => {
  it("moves the first shape along a direction until it touches the second", () => {
    expect(slide(rect(0, 20, 10, 10), rect(0, 0, 10, 10), vec(0, -1))).toEqual(vec(0, -10));
    const diagonal = slide(rect(20, 20, 10, 10), rect(0, 0, 10, 10), vec(-1, -1))!;
    expect(diagonal.x).toBeCloseTo(-10, 9);
    expect(diagonal.y).toBeCloseTo(-10, 9);
  });

  it("is zero for shapes that overlap and null when the direction misses", () => {
    expect(slide(rect(0, 0, 10, 10), rect(5, 5, 10, 10), vec(1, 0))).toEqual(vec(0, 0));
    expect(slide(rect(0, 20, 10, 10), rect(0, 0, 10, 10), vec(1, 0))).toBeNull();
  });

  it("leaves disjoint shapes touching but not overlapping when it hits", () => {
    const hulls = fc.array(pointArb, { minLength: 3, maxLength: 12 }).map((ps) => convexHull(ps)).filter((h) => h.length >= 3 && area(h) > 1);
    fc.assert(
      fc.property(hulls, hulls, pointArb, (a, b, dir) => {
        fc.pre(!overlaps(a, b) && (dir.x !== 0 || dir.y !== 0));
        const d = slide(a, b, dir);
        fc.pre(d !== null);
        const moved = a.map((p) => vec(p.x + d!.x, p.y + d!.y));
        expect(overlaps(moved, b)).toBe(false);
        expect(Math.hypot(separation(moved, b).x, separation(moved, b).y)).toBeLessThan(1e-6);
      }),
    );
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
