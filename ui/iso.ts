// Isometric projection of axis-aligned boxes (mm) for the flat-pack manual. Pure and deterministic: no DOM, no React.
// Axes follow core/model.ts: x is width, y is up, z is depth. The viewer looks from (+x, +y, +z), so each box shows
// three faces: top (+y), right (+x) and left (+z). Screen y grows downwards, as in SVG.
import type { Solid } from "../core/types";

export type Vec3 = readonly [number, number, number];
export type Pt = [number, number];
export type FaceKind = "top" | "right" | "left";

export interface IsoFace {
  kind: FaceKind;
  points: Pt[];
}

export interface IsoBox {
  /** partId#copy, unique per solid. */
  key: string;
  partId: string;
  copy: number;
  highlight: boolean;
  /** drawn back to front: left, right, top. */
  faces: IsoFace[];
}

export interface IsoArrow {
  key: string;
  /** starts where the line leaves the exploded box, ends at the face where the part attaches. */
  from: Pt;
  to: Pt;
  /** a filled triangle at `to`. */
  head: Pt[];
}

export interface ViewBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface IsoScene {
  /** painter's order: draw in array order. */
  boxes: IsoBox[];
  arrows: IsoArrow[];
  viewBox: ViewBox;
  /** screen bounds of the highlighted boxes, or null when none is highlighted. */
  highlightBounds: ViewBox | null;
  /** number of highlighted solids (for the "×N" callout). */
  highlightCount: number;
  /** one hundredth of the longer viewBox side, for sizes that scale with the drawing. */
  unit: number;
}

export interface IsoOptions {
  highlight?: readonly string[];
  /** mm offset applied to highlighted solids. */
  explode?: Vec3;
  /** padding as a fraction of the longer side (default 0.08). */
  padding?: number;
}

const COS30 = Math.sqrt(3) / 2;
const EPS = 1e-6;
const round = (v: number): number => Math.round(v * 100) / 100 + 0; // + 0 turns -0 into 0

export function project([x, y, z]: Vec3): Pt {
  return [round((x - z) * COS30), round((x + z) / 2 - y)];
}

export const pointsAttr = (pts: readonly Pt[]): string => pts.map(([x, y]) => `${x},${y}`).join(" ");
export const viewBoxAttr = (v: ViewBox): string => `${v.x} ${v.y} ${v.w} ${v.h}`;

interface Placed {
  key: string;
  solid: Solid;
  highlight: boolean;
  min: Vec3;
  max: Vec3;
  depth: number;
  faces: IsoFace[];
  bounds: ViewBox;
}

function facesOf(min: Vec3, max: Vec3): IsoFace[] {
  const [x0, y0, z0] = min;
  const [x1, y1, z1] = max;
  const p = (x: number, y: number, z: number) => project([x, y, z]);
  return [
    { kind: "left", points: [p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1)] },
    { kind: "right", points: [p(x1, y0, z0), p(x1, y0, z1), p(x1, y1, z1), p(x1, y1, z0)] },
    { kind: "top", points: [p(x0, y1, z0), p(x1, y1, z0), p(x1, y1, z1), p(x0, y1, z1)] },
  ];
}

function boundsOf(pts: readonly Pt[]): ViewBox {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const [x, y] of pts) {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y);
    x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

const overlaps = (a: ViewBox, b: ViewBox) =>
  a.x < b.x + b.w - EPS && b.x < a.x + a.w - EPS && a.y < b.y + b.h - EPS && b.y < a.y + a.h - EPS;

/** a lies wholly on the far side of b along some axis (the viewer is at +∞ on every axis). */
const farther = (a: Placed, b: Placed) => [0, 1, 2].some((k) => a.max[k]! <= b.min[k]! + EPS);

const byDepth = (a: Placed, b: Placed) => a.depth - b.depth || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);

/** Painter's order: a topological sort of "must be drawn before" between boxes that overlap on screen, ties by depth. */
function paintOrder<T extends Placed>(items: readonly T[]): T[] {
  const n = items.length;
  const after: number[][] = items.map(() => []);
  const indegree = new Array<number>(n).fill(0);
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const a = items[i]!, b = items[j]!;
      if (!overlaps(a.bounds, b.bounds)) continue;
      const ab = farther(a, b), ba = farther(b, a);
      if (ab === ba) continue; // intersecting or ambiguous: depth decides
      const [from, to] = ab ? [i, j] : [j, i];
      after[from]!.push(to);
      indegree[to]!++;
    }
  }
  const done = new Array<boolean>(n).fill(false);
  const out: T[] = [];
  while (out.length < n) {
    let pick = -1;
    for (let i = 0; i < n; i++) {
      if (done[i] || indegree[i]! > 0) continue;
      if (pick < 0 || byDepth(items[i]!, items[pick]!) < 0) pick = i;
    }
    if (pick < 0) {
      // a cycle (only with intersecting boxes): draw the farthest remaining box
      for (let i = 0; i < n; i++) if (!done[i] && (pick < 0 || byDepth(items[i]!, items[pick]!) < 0)) pick = i;
    }
    done[pick] = true;
    out.push(items[pick]!);
    for (const t of after[pick]!) indegree[t]!--;
  }
  return out;
}

/** Cyrus-Beck: the parameter at which the segment p→q leaves the convex polygon (0 if p is outside it). */
function exitParam(p: Pt, q: Pt, poly: readonly Pt[]): number {
  const d: Pt = [q[0] - p[0], q[1] - p[1]];
  const area = poly.reduce((s, a, i) => {
    const b = poly[(i + 1) % poly.length]!;
    return s + a[0] * b[1] - b[0] * a[1];
  }, 0);
  if (Math.abs(area) < EPS) return 0;
  const sign = area > 0 ? 1 : -1;
  let tIn = 0, tOut = 1;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!, b = poly[(i + 1) % poly.length]!;
    // inward normal for this winding
    const nx = -(b[1] - a[1]) * sign, ny = (b[0] - a[0]) * sign;
    const num = nx * (p[0] - a[0]) + ny * (p[1] - a[1]);
    const den = nx * d[0] + ny * d[1];
    if (Math.abs(den) < EPS) {
      if (num < 0) return 0; // parallel and outside
      continue;
    }
    const t = -num / den;
    if (den > 0) tIn = Math.max(tIn, t);
    else tOut = Math.min(tOut, t);
  }
  return tIn <= EPS && tOut > tIn ? tOut : 0;
}

export function isoScene(solids: readonly Solid[], opts: IsoOptions = {}): IsoScene {
  const hl = new Set(opts.highlight ?? []);
  const e: Vec3 = opts.explode ?? [0, 0, 0];
  const exploding = e.some((v) => Math.abs(v) > EPS);
  const placed: Placed[] = solids.map((s) => {
    const highlight = hl.has(s.partId);
    const c: Vec3 = highlight ? [s.center[0] + e[0], s.center[1] + e[1], s.center[2] + e[2]] : s.center;
    const min: Vec3 = [c[0] - s.size[0] / 2, c[1] - s.size[1] / 2, c[2] - s.size[2] / 2];
    const max: Vec3 = [c[0] + s.size[0] / 2, c[1] + s.size[1] / 2, c[2] + s.size[2] / 2];
    const faces = facesOf(min, max);
    return { key: `${s.partId}#${s.copy}`, solid: s, highlight, min, max, depth: c[0] + c[1] + c[2], faces, bounds: boundsOf(faces.flatMap((f) => f.points)) };
  });
  const ordered = paintOrder(placed);

  const rawArrows: { key: string; from: Pt; to: Pt }[] = [];
  if (exploding) {
    for (const b of placed) {
      if (!b.highlight) continue;
      const s = b.solid;
      // f scales e to the final box's face in the explode direction; the arrow ends on the opposite face (where it attaches)
      let f = Infinity;
      for (let k = 0; k < 3; k++) if (Math.abs(e[k]!) > EPS) f = Math.min(f, s.size[k]! / 2 / Math.abs(e[k]!));
      const slot: Vec3 = [s.center[0] - e[0] * f, s.center[1] - e[1] * f, s.center[2] - e[2] * f];
      const start = project([s.center[0] + e[0], s.center[1] + e[1], s.center[2] + e[2]]);
      const end = project(slot);
      const t = exitParam(start, end, hexagon(b.faces));
      if (t >= 1 - EPS) continue; // the slot is hidden inside the floating box: no room for an arrow
      const from: Pt = [round(start[0] + (end[0] - start[0]) * t), round(start[1] + (end[1] - start[1]) * t)];
      rawArrows.push({ key: b.key, from, to: end });
    }
  }

  const all: Pt[] = [...placed.flatMap((b) => b.faces.flatMap((f) => f.points)), ...rawArrows.flatMap((a) => [a.from, a.to])];
  const viewBox = fit(all, opts.padding ?? 0.08);
  const unit = round(Math.max(viewBox.w, viewBox.h) / 100);
  const arrows = rawArrows.map((a) => ({ ...a, head: arrowHead(a.from, a.to, unit * 3.2) }));
  const lit = placed.filter((b) => b.highlight);
  return {
    boxes: ordered.map((b) => ({ key: b.key, partId: b.solid.partId, copy: b.solid.copy, highlight: b.highlight, faces: b.faces })),
    arrows,
    viewBox,
    highlightBounds: lit.length ? boundsOf(lit.flatMap((b) => b.faces.flatMap((f) => f.points))) : null,
    highlightCount: lit.length,
    unit,
  };
}

/** The six outline corners of a box from its three visible faces, in order around the hull. */
function hexagon(faces: readonly IsoFace[]): Pt[] {
  const pts = faces.flatMap((f) => f.points);
  return convexHull([...new Map(pts.map((p) => [`${p[0]},${p[1]}`, p])).values()]);
}

function convexHull(points: Pt[]): Pt[] {
  const pts = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (pts.length < 3) return pts;
  const cross = (o: Pt, a: Pt, b: Pt) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: Pt[] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2]!, lower[lower.length - 1]!, p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: Pt[] = [];
  for (const p of [...pts].reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2]!, upper[upper.length - 1]!, p) <= 0) upper.pop();
    upper.push(p);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

function arrowHead(from: Pt, to: Pt, size: number): Pt[] {
  const dx = to[0] - from[0], dy = to[1] - from[1];
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len;
  const s = Math.min(size, len * 0.6);
  const bx = to[0] - ux * s, by = to[1] - uy * s;
  return [to, [round(bx - uy * s * 0.5), round(by + ux * s * 0.5)], [round(bx + uy * s * 0.5), round(by - ux * s * 0.5)]];
}

/** The smallest box around the points, padded on every side by `padding` times its longer side. */
export function fit(points: readonly Pt[], padding = 0.08): ViewBox {
  if (points.length === 0) return { x: 0, y: 0, w: 100, h: 100 };
  const b = boundsOf(points);
  const pad = Math.max(b.w, b.h, 1) * padding;
  return { x: round(b.x - pad), y: round(b.y - pad), w: round(b.w + 2 * pad), h: round(b.h + 2 * pad) };
}
