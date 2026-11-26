import { add, distance, scale, sides, vec, type Vec2 } from "../geometry";
import type { Face } from "../types";
import { rect, side, type Unfolding } from "./build";

const front = (f: Face): Face => ({ ...f, front: true });

export function boxUnfolding(w: number, h: number, d: number): Unfolding {
  return {
    faces: [
      rect("top", d, 0, w, d),
      front(rect("front", d, d, w, h)),
      rect("bottom", d, d + h, w, d),
      rect("back", d, 2 * d + h, w, h),
      rect("left", 0, d, d, h),
      rect("right", d + w, d, d, h),
    ],
    cuts: [
      { tab: side("left", 0), mate: side("top", 3) },
      { tab: side("left", 2), mate: side("bottom", 3) },
      { tab: side("left", 3), mate: side("back", 3) },
      { tab: side("right", 0), mate: side("top", 1) },
      { tab: side("right", 2), mate: side("bottom", 1) },
      { tab: side("right", 1), mate: side("back", 1) },
      { tab: side("back", 2), mate: side("top", 0) },
    ],
    attach: "bottom",
  };
}

const AROUND = ["front", "right", "back", "left"];

export function pyramidUnfolding(base: number, height: number): Unfolding {
  const slant = Math.hypot(height, base / 2);
  const square = rect("base", slant, slant, base, base);
  const triangles = sides(square.poly).map(([a, b], i): Face => {
    const outward = vec((b.y - a.y) / base, -(b.x - a.x) / base);
    const apex = add(scale(add(a, b), 0.5), scale(outward, slant));
    const face = { id: AROUND[i]!, poly: [b, a, apex] };
    return i === 0 ? front(face) : face;
  });
  return {
    faces: [square, ...triangles],
    cuts: AROUND.map((id, i) => ({ tab: side(id, 1), mate: side(AROUND[(i + 3) % 4]!, 2) })),
    attach: "base",
  };
}

export function triprismUnfolding(base: number, height: number, length: number): Unfolding {
  const s = Math.hypot(height, base / 2);
  return {
    faces: [
      rect("left", 0, height, s, length),
      rect("base", s, height, base, length),
      rect("right", s + base, height, s, length),
      front({ id: "front", poly: [vec(s + base, height), vec(s, height), vec(s + base / 2, 0)] }),
      {
        id: "rear",
        poly: [vec(s, height + length), vec(s + base, height + length), vec(s + base / 2, 2 * height + length)],
      },
    ],
    cuts: [
      { tab: side("left", 3), mate: side("right", 1) },
      { tab: side("left", 0), mate: side("front", 1) },
      { tab: side("right", 0), mate: side("front", 2) },
      { tab: side("left", 2), mate: side("rear", 2) },
      { tab: side("right", 2), mate: side("rear", 1) },
    ],
    attach: "base",
  };
}

const TOP_SIDE_OF_STRIP = [2, 1, 0, 5, 4, 3];
const bottomSideOfStrip = (j: number) => (j + 3) % 6;
const CAP_STRIP = 1;
const FRONT_STRIP = 4;
export const FRONT_HEX_SIDE = TOP_SIDE_OF_STRIP[FRONT_STRIP]!;
export const stripOfHexSide = (side: number) => TOP_SIDE_OF_STRIP.indexOf(side);
const turn = (p: Vec2): Vec2 => vec(-p.y, p.x);

export const hexagon = (width: number, depth: number): Vec2[] => [
  vec(width / 2, 0),
  vec(width / 4, depth / 2),
  vec(-width / 4, depth / 2),
  vec(-width / 2, 0),
  vec(-width / 4, -depth / 2),
  vec(width / 4, -depth / 2),
];

export function hexprismUnfolding(width: number, depth: number, length: number, lying: boolean): Unfolding {
  const hex = hexagon(width, depth);
  const lengths = sides(hex).map(([a, b]) => distance(a, b));
  const widths = TOP_SIDE_OF_STRIP.map((k) => lengths[k]!);
  const xs = widths.map((_, j) => widths.slice(0, j).reduce((s, w) => s + w, 0));
  const strip = widths.map((w, j) => {
    const r = rect(`side-${j + 1}`, xs[j]!, depth, w, length);
    return j === FRONT_STRIP ? front(r) : r;
  });
  const capX = xs[CAP_STRIP]! + width / 4;
  const cap = (id: string, y: number): Face => ({ id, poly: hex.map((p) => vec(capX + p.x, y + p.y)) });
  const faces = [...strip, cap("top", depth / 2), cap("bottom", depth + length + depth / 2)];
  const others = strip.map((_, j) => j).filter((j) => j !== CAP_STRIP);
  const stripId = (j: number) => `side-${j + 1}`;
  return {
    faces: lying ? faces.map((f) => ({ ...f, poly: f.poly.map(turn) })) : faces,
    cuts: [
      { tab: side(stripId(0), 3), mate: side(stripId(5), 1) },
      ...others.map((j) => ({ tab: side(stripId(j), 0), mate: side("top", TOP_SIDE_OF_STRIP[j]!) })),
      ...others.map((j) => ({ tab: side(stripId(j), 2), mate: side("bottom", bottomSideOfStrip(j)) })),
    ],
    attach: "bottom",
  };
}
