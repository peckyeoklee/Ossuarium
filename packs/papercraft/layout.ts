import type { Part } from "../../core/types";
import { add, axisOf, bounds, dot, orientedBox, rotate90, scale, sides, sub, unit, vec, type Box, type Vec2 } from "./geometry";
import type { PaperAttrs, Side, View } from "./types";

/** Where a part glues on, as the direction from it towards its parent, in canvas px (y down). */
export const TOWARDS_PARENT: Record<Side, Vec2> = {
  top: vec(0, 1),
  bottom: vec(0, -1),
  left: vec(1, 0),
  right: vec(-1, 0),
  front: vec(0, 0),
  back: vec(0, 0),
};

const EPS = 1e-9;
const ELONGATED = 1.3;
const SNAP = (12 * Math.PI) / 180;

type Interval = [number, number];

function project(points: readonly Vec2[], axis: Vec2): Interval {
  const ds = points.map((p) => dot(p, axis));
  return [Math.min(...ds), Math.max(...ds)];
}

/** The moves `t` along `u` for which convex `a + t·u` meets convex `b`, or null when it never does. */
export function meeting(a: readonly Vec2[], b: readonly Vec2[], u: Vec2): Interval | null {
  const axes = [...sides(a), ...sides(b)].flatMap(([p, q]) => {
    const n = rotate90(sub(q, p));
    const len = Math.hypot(n.x, n.y);
    return len > EPS ? [scale(n, 1 / len)] : [];
  });
  let lo = -Infinity;
  let hi = Infinity;
  for (const n of axes) {
    const [a0, a1] = project(a, n);
    const [b0, b1] = project(b, n);
    const k = dot(u, n);
    if (Math.abs(k) < EPS) {
      if (a1 < b0 - EPS || b1 < a0 - EPS) return null;
      continue;
    }
    const [t0, t1] = k > 0 ? [(b0 - a1) / k, (b1 - a0) / k] : [(b1 - a0) / k, (b0 - a1) / k];
    lo = Math.max(lo, t0);
    hi = Math.min(hi, t1);
  }
  return lo <= hi + EPS ? [lo, hi] : null;
}

const moved = (poly: readonly Vec2[], by: Vec2) => poly.map((p) => add(p, by));

/** How far past its parent's edge a glued part's middle stays, canvas px. */
const CLEAR = 1;
const SEARCH_STEPS = 24;

/**
 * Glues a part onto its parent from one side, in any number of dimensions: `touch(s)` is where the part
 * just touches its parent after sliding `s` across towards the parent's middle (or null when it never
 * meets it), and `clearance(at)` how far its middle falls short of clearing the parent's edge. The part
 * slides across no further than it must for its middle to clear that edge while it touches.
 */
export function settle<P>(touch: (s: number) => P | null, clearance: (at: P) => number, reach: number, lift: (at: P, by: number) => P): P | null {
  const first = touch(0);
  if (!first || clearance(first) <= 0) return first;
  const far = touch(reach);
  if (!far || clearance(far) > 0) return lift(first, clearance(first));
  let [lo, hi] = [0, reach];
  for (let i = 0; i < SEARCH_STEPS; i++) {
    const mid = (lo + hi) / 2;
    const at = touch(mid);
    if (at && clearance(at) <= 0) hi = mid;
    else lo = mid;
  }
  return touch(hi);
}

/**
 * The shift that glues a part onto its parent from `side`: across first, only when the part floats
 * wholly beside its parent, until half the narrower of the two lines up; then along the glue direction
 * until they just touch, moving across towards the parent's middle only as far as the part's middle
 * needs to clear the parent's edge; then on by `overlap` for a part glued over its parent's back.
 */
export function glueShift(part: readonly Vec2[], parent: readonly Vec2[], side: Side, overlap = 0): Vec2 {
  const u = TOWARDS_PARENT[side];
  if (u.x === 0 && u.y === 0) return vec(0, 0);
  const across = rotate90(u);
  const [p0, p1] = project(part, across);
  const [q0, q1] = project(parent, across);
  const need = Math.min(p1 - p0, q1 - q0) / 2;
  const lined = p1 < q0 + need ? q0 + need - p1 : p0 > q1 - need ? q1 - need - p0 : 0;
  const toMiddle = (q0 + q1) / 2 - (p0 + p1) / 2 - lined;
  const way = scale(across, Math.sign(toMiddle));
  const [b0] = project(parent, u);
  const touch = (s: number) => {
    const start = add(scale(across, lined), scale(way, s));
    const span = meeting(moved(part, start), parent, u);
    return span ? add(start, scale(u, span[0])) : null;
  };
  const clearance = (at: Vec2) => {
    const [a0, a1] = project(moved(part, at), u);
    return (a0 + a1) / 2 - (b0 - CLEAR);
  };
  const at = settle(touch, clearance, Math.abs(toMiddle), (p, by) => add(p, scale(u, -by))) ?? scale(across, lined);
  return add(at, scale(u, Math.max(0, Math.min(overlap, -clearance(at)))));
}

export interface Laid {
  part: Part<PaperAttrs>;
  /** The drawn outline after gluing, canvas px. */
  hull: Vec2[];
  /** How far gluing moved it, canvas px. */
  shift: Vec2;
}

/** An outline grown by `by` about the middle of its box. */
function grownAbout(hull: readonly Vec2[], by: number): Vec2[] {
  if (by === 1) return [...hull];
  const b = bounds(hull);
  const c = vec(b.x + b.w / 2, b.y + b.h / 2);
  return hull.map((p) => add(c, scale(sub(p, c), by)));
}

/** Parents before children, siblings in drawing order; a part whose parent is not among them starts a tree of its own. */
export function parentFirst<P extends { id: string; place: { parent: { value: string | null } } }>(parts: readonly P[]): P[] {
  const out: P[] = [];
  const ids = new Set(parts.map((p) => p.id));
  const ready = parts.filter((p) => p.place.parent.value === null || !ids.has(p.place.parent.value));
  while (ready.length > 0) {
    const next = ready.shift()!;
    out.push(next);
    ready.push(...parts.filter((p) => p.place.parent.value === next.id));
  }
  return out;
}

/**
 * Glues every drawn outline onto its parent's, parents first, each part carrying its children with it:
 * the drawing as the folded monster will stand, still in canvas px. A part grows by its `growth`, and a
 * part glued over its parent's back, or onto a parent built as a flat card, overlaps it a little.
 */
export function glued(parts: readonly Part<PaperAttrs>[], growth: ReadonlyMap<string, number> = new Map(), cards: ReadonlySet<string> = new Set()): Map<string, Laid> {
  const laid = new Map<string, Laid>();
  for (const part of parentFirst(parts)) {
    const parent = part.place.parent.value === null ? undefined : laid.get(part.place.parent.value);
    const carried = parent ? parent.shift : vec(0, 0);
    const hull = moved(grownAbout(part.attrs.hull, growth.get(part.id) ?? 1), carried);
    const side = part.place.side.value as Side;
    const over = part.place.layer < 0 || (parent !== undefined && cards.has(parent.part.id));
    const own = parent ? glueShift(hull, parent.hull, side, over ? overlapOf(hull, parent.hull, side) : 0) : vec(0, 0);
    laid.set(part.id, { part, hull: moved(hull, own), shift: add(carried, own) });
  }
  return laid;
}

/** How far a part glued over its parent's back overlaps it: a tenth of the shorter of the two along the glue direction. */
export function overlapOf(part: readonly Vec2[], parent: readonly Vec2[], side: Side): number {
  const u = TOWARDS_PARENT[side];
  const [a0, a1] = project(part, u);
  const [b0, b1] = project(parent, u);
  return GLUE_SHARE * Math.min(a1 - a0, b1 - b0);
}

const GLUE_SHARE = 0.1;

/** Millimetres per canvas px, so that the glued monster, pen marks left out, stands `heightMm` tall. */
export function scaleOf(laid: ReadonlyMap<string, Laid>, heightMm: number): number {
  const tall = bounds([...laid.values()].flatMap((l) => l.hull)).h;
  return heightMm / Math.max(tall, EPS);
}

export interface Pose {
  /** The angle of the part's own x axis in model axes (y up), radians. */
  turn: number;
  /** Extent along and across that axis, canvas px. */
  w: number;
  h: number;
  /** Centre of that box, canvas px. */
  centre: Vec2;
}

/**
 * How a part lies on the page: along its long axis when it has one that is not within a few degrees of
 * level or upright, else square to the page.
 */
export function poseOf(hull: readonly Vec2[]): Pose {
  const { angle, aspect } = axisOf(hull);
  const off = Math.min(angle % (Math.PI / 2), Math.PI / 2 - (angle % (Math.PI / 2)));
  if (aspect < ELONGATED || off <= SNAP) {
    const b: Box = bounds(hull);
    return { turn: 0, w: b.w, h: b.h, centre: vec(b.x + b.w / 2, b.y + b.h / 2) };
  }
  const { long, across, centre } = orientedBox(hull, angle);
  return { turn: -angle, w: long, h: across, centre };
}

/** The unit vector, in model axes, from a part's drawn centre away from its parent's. */
export function awayFrom(part: Vec2, parent: Vec2): Vec2 {
  const d = vec(part.x - parent.x, parent.y - part.y);
  return Math.hypot(d.x, d.y) < EPS ? vec(0, 1) : unit(d);
}

export const isView = (v: string): v is View => v === "front" || v === "side";
