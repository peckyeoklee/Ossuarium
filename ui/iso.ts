// Isometric line art of the model's solids (mm) for the flat-pack manual. Pure and deterministic: no DOM, no React.
// Axes follow core/model.ts: x is width, y is up, z is depth. The viewer looks from (+x, +y, +z). Screen y grows
// downwards, as in SVG. Every solid is drawn as a low-poly mesh of its primitive inside its bounding box
// (center ± size / 2): box, cylinder, cone, sphere, wedge, pyramid or cutout.
import type { Axis, Primitive, Solid } from "../core/types";

export type Vec3 = readonly [number, number, number];
export type Pt = [number, number];
/** the box face a mesh face mostly looks along: top (+y), right (+x) or left (+z). */
export type FaceKind = "top" | "right" | "left";
/** a straight line on screen. */
export type Seg = [Pt, Pt];

export interface IsoFace {
  kind: FaceKind;
  /** 0 (lightest) to 4 (darkest): the fill shade from a fixed light, so curved surfaces read round. */
  tone: 0 | 1 | 2 | 3 | 4;
  points: Pt[];
  /** light inner edges (creases between two visible faces), drawn right after this face. */
  creases: Seg[];
  /** bold silhouette edges, drawn right after this face (cutouts only; convex solids use `outline`). */
  edges: Seg[];
}

export interface IsoBox {
  /** partId#copy, unique per solid. */
  key: string;
  partId: string;
  copy: number;
  /** the primitive drawn (a cutout with an unusable outline is drawn as a box). */
  kind: Primitive;
  highlight: boolean;
  /** visible faces in painter's order (far first). */
  faces: IsoFace[];
  /** bold silhouette of a convex solid, drawn after its faces; null for cutouts, which carry bold `edges`. */
  outline: Pt[] | null;
  /** how much the minimum drawn size enlarged this solid about its centre (1 = true size). */
  scale: number;
}

export interface IsoArrow {
  key: string;
  /** starts where the line leaves the exploded solid, ends at the face where the part attaches. */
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
  /** screen bounds of the highlighted solids, or null when none is highlighted. */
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
  /**
   * Minimum drawn size as a fraction of the longer side of the whole drawing (default MIN_SIZE). A solid whose
   * projected longer side is smaller is enlarged about its own centre up to it; nothing is ever shrunk. 0 turns it off.
   */
  minSize?: number;
  /**
   * Turn the model about the vertical axis before drawing, in degrees (default 0: the front, +z, is the left face).
   * 35 turns the front towards the viewer, so parts glued on the front of a round body (eyes, a mouth) are drawn on
   * it, not on its edge. Visibility, shading and the painter's order are all worked out after the turn.
   */
  yaw?: number;
}

/** Default minimum drawn size: 5 % of the drawing's longer side, so eyes and fangs stay visible. */
export const MIN_SIZE = 0.05;
/** Segments around a cylinder or cone, and longitudes × latitude bands of a sphere. */
export const SEGMENTS = 12;
export const SPHERE = { around: 8, bands: 6 } as const;

const COS30 = Math.sqrt(3) / 2;
const EPS = 1e-6;
/** neighbouring visible faces whose normals differ by less than ~50° are one smooth surface: no line between them. */
const SMOOTH = Math.cos((50 * Math.PI) / 180);
const VIEW: Vec3 = [1 / Math.sqrt(3), 1 / Math.sqrt(3), 1 / Math.sqrt(3)];
/** the light: mostly from above, a little from +x, so top is lightest, right is mid and left (+z) is darkest. */
const LIGHT: Vec3 = norm([0.5, 1, -0.1]);
const round = (v: number): number => Math.round(v * 100) / 100 + 0; // + 0 turns -0 into 0

export function project([x, y, z]: Vec3): Pt {
  return [round((x - z) * COS30), round((x + z) / 2 - y)];
}

export const pointsAttr = (pts: readonly Pt[]): string => pts.map(([x, y]) => `${x},${y}`).join(" ");
export const viewBoxAttr = (v: ViewBox): string => `${v.x} ${v.y} ${v.w} ${v.h}`;
/** an SVG path `d` for separate line segments. */
export const segsPath = (segs: readonly Seg[]): string => segs.map(([a, b]) => `M${a[0]} ${a[1]}L${b[0]} ${b[1]}`).join("");

// ---------- vectors ----------
type V = [number, number, number];
const sub = (a: Vec3, b: Vec3): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function norm(a: Vec3): V {
  const l = Math.hypot(a[0], a[1], a[2]);
  return l < EPS ? [0, 0, 0] : [a[0] / l, a[1] / l, a[2] / l];
}
/** Newell's normal of a planar polygon (follows the winding). */
function newell(pts: readonly Vec3[]): V {
  const n: V = [0, 0, 0];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]!, b = pts[(i + 1) % pts.length]!;
    n[0] += (a[1] - b[1]) * (a[2] + b[2]);
    n[1] += (a[2] - b[2]) * (a[0] + b[0]);
    n[2] += (a[0] - b[0]) * (a[1] + b[1]);
  }
  return norm(n);
}
const centroid = (pts: readonly Vec3[]): V => {
  const c: V = [0, 0, 0];
  for (const p of pts) for (let k = 0; k < 3; k++) c[k]! += p[k]! / pts.length;
  return c;
};

// ---------- meshes ----------
/** A closed mesh in unit local coordinates (-1..1 on each axis), faces wound outwards. */
interface Mesh {
  kind: Primitive;
  convex: boolean;
  verts: V[];
  faces: number[][];
  /** a face nothing else in the mesh can hide (a cutout's front), drawn after the others. */
  front?: number;
}

/** Local axes for an orientation: [u, v, w] world indices, w along the axis. */
const FRAME: Record<Axis, [number, number, number]> = { y: [0, 2, 1], x: [1, 2, 0], z: [0, 1, 2] };

/** Turns local (u, v, w) into world-axis order for the given frame. */
function place(f: readonly [number, number, number], u: number, v: number, w: number): V {
  const p: V = [0, 0, 0];
  p[f[0]] = u;
  p[f[1]] = v;
  p[f[2]] = w;
  return p;
}

/** A ring of n points round the axis. The 15° phase (for 12) puts a vertex where the iso silhouette touches. */
function ring(f: readonly [number, number, number], n: number, w: number, r = 1): V[] {
  const phase = n === SEGMENTS ? Math.PI / 12 : 0;
  return Array.from({ length: n }, (_, k) => {
    const t = phase + (2 * Math.PI * k) / n;
    return place(f, r * Math.cos(t), r * Math.sin(t), w);
  });
}

const range = (n: number, from = 0): number[] => Array.from({ length: n }, (_, k) => from + k);

function boxMesh(): Mesh {
  const verts: V[] = [];
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) verts.push([x, y, z]);
  const i = (x: number, y: number, z: number) => x * 4 + y * 2 + z;
  // -x, +x, -y, +y, -z, +z
  const faces = [
    [i(0, 0, 0), i(0, 0, 1), i(0, 1, 1), i(0, 1, 0)],
    [i(1, 0, 0), i(1, 1, 0), i(1, 1, 1), i(1, 0, 1)],
    [i(0, 0, 0), i(1, 0, 0), i(1, 0, 1), i(0, 0, 1)],
    [i(0, 1, 0), i(0, 1, 1), i(1, 1, 1), i(1, 1, 0)],
    [i(0, 0, 0), i(0, 1, 0), i(1, 1, 0), i(1, 0, 0)],
    [i(0, 0, 1), i(1, 0, 1), i(1, 1, 1), i(0, 1, 1)],
  ];
  return { kind: "box", convex: true, verts, faces };
}

function cylinderMesh(axis: Axis): Mesh {
  const f = FRAME[axis], n = SEGMENTS;
  const verts = [...ring(f, n, -1), ...ring(f, n, 1)];
  const faces = range(n).map((k) => [k, (k + 1) % n, n + ((k + 1) % n), n + k]);
  faces.push(range(n), range(n, n));
  return { kind: "cylinder", convex: true, verts, faces };
}

function coneMesh(axis: Axis): Mesh {
  const f = FRAME[axis], n = SEGMENTS;
  const verts = [...ring(f, n, -1), place(f, 0, 0, 1)];
  const faces = range(n).map((k) => [k, (k + 1) % n, n]);
  faces.push(range(n));
  return { kind: "cone", convex: true, verts, faces };
}

function pyramidMesh(axis: Axis): Mesh {
  const f = FRAME[axis];
  const verts = [place(f, -1, -1, -1), place(f, 1, -1, -1), place(f, 1, 1, -1), place(f, -1, 1, -1), place(f, 0, 0, 1)];
  return { kind: "pyramid", convex: true, verts, faces: [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4], [0, 1, 2, 3]] };
}

function sphereMesh(): Mesh {
  const f = FRAME.y, { around: n, bands: m } = SPHERE;
  const verts: V[] = [place(f, 0, 0, -1)];
  for (let i = 1; i < m; i++) {
    const phi = Math.PI - (Math.PI * i) / m; // from the bottom pole up
    verts.push(...ring(f, n, Math.cos(phi), Math.sin(phi)));
  }
  const top = verts.length;
  verts.push(place(f, 0, 0, 1));
  const at = (band: number, k: number) => 1 + band * n + (k % n);
  const faces: number[][] = [];
  for (let k = 0; k < n; k++) faces.push([0, at(0, k), at(0, k + 1)]);
  for (let b = 0; b < m - 2; b++) for (let k = 0; k < n; k++) faces.push([at(b, k), at(b + 1, k), at(b + 1, k + 1), at(b, k + 1)]);
  for (let k = 0; k < n; k++) faces.push([at(m - 2, k), top, at(m - 2, k + 1)]);
  return { kind: "sphere", convex: true, verts, faces };
}

/**
 * A right triangular prism. The right-angle edge runs along the box's min corner and the slope always faces the viewer:
 * axis y, a ramp rising to the back (profile in z–y, along x); axis x, a ramp falling to +x (profile in x–y, along z);
 * axis z, an upright corner block (profile in z–x, along y).
 */
const WEDGE: Record<Axis, [number, number, number]> = { y: [2, 1, 0], x: [0, 1, 2], z: [2, 0, 1] }; // [p, q, extrude]
function wedgeMesh(axis: Axis): Mesh {
  const [p, q, e] = WEDGE[axis];
  const pt = (a: number, b: number, c: number): V => {
    const v: V = [0, 0, 0];
    v[p] = a;
    v[q] = b;
    v[e] = c;
    return v;
  };
  const tri: [number, number][] = [[-1, -1], [1, -1], [-1, 1]];
  const verts = [...tri.map(([a, b]) => pt(a, b, -1)), ...tri.map(([a, b]) => pt(a, b, 1))];
  return { kind: "wedge", convex: true, verts, faces: [[0, 1, 2], [3, 4, 5], [0, 1, 4, 3], [1, 2, 5, 4], [2, 0, 3, 5]] };
}

/** The outline cleaned up: clamped to 0..1, repeated points dropped. null when it cannot make a solid. */
export function cleanOutline(outline: readonly (readonly [number, number])[] | undefined): [number, number][] | null {
  if (!outline || outline.length < 3) return null;
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  const pts: [number, number][] = [];
  for (const p of outline) {
    if (!Number.isFinite(p[0]) || !Number.isFinite(p[1])) return null;
    const q: [number, number] = [clamp(p[0]), clamp(p[1])];
    const last = pts[pts.length - 1];
    if (!last || Math.abs(last[0] - q[0]) > EPS || Math.abs(last[1] - q[1]) > EPS) pts.push(q);
  }
  if (pts.length > 1 && Math.abs(pts[0]![0] - pts[pts.length - 1]![0]) < EPS && Math.abs(pts[0]![1] - pts[pts.length - 1]![1]) < EPS) pts.pop();
  if (pts.length < 3) return null;
  return Math.abs(area2(pts)) < 1e-4 ? null : pts;
}
const area2 = (pts: readonly (readonly [number, number])[]) =>
  pts.reduce((s, a, i) => {
    const b = pts[(i + 1) % pts.length]!;
    return s + a[0] * b[1] - b[0] * a[1];
  }, 0);

/**
 * A cutout: the outline (0..1 of w × h, origin at the top-left, v growing downwards as in a picture) on the x–y
 * plane, extruded along z by d.
 */
function cutoutMesh(outline: readonly [number, number][]): Mesh {
  // to local -1..1 with y up, wound counter-clockwise seen from +z
  let pts = outline.map(([u, v]): [number, number] => [u * 2 - 1, 1 - v * 2]);
  if (area2(pts) < 0) pts = [...pts].reverse();
  const n = pts.length;
  const verts: V[] = [...pts.map(([x, y]): V => [x, y, -1]), ...pts.map(([x, y]): V => [x, y, 1])];
  const faces = range(n).map((k) => [k, (k + 1) % n, n + ((k + 1) % n), n + k]);
  faces.push(range(n).reverse(), range(n, n));
  // every point of the solid has z ≤ the front face and the viewer is at +z, so the front face is never hidden
  return { kind: "cutout", convex: false, verts, faces, front: faces.length - 1 };
}

function meshOf(s: Solid): Mesh {
  const axis = s.axis ?? "y";
  switch (s.kind ?? "box") {
    case "cylinder":
      return cylinderMesh(axis);
    case "cone":
      return coneMesh(axis);
    case "sphere":
      return sphereMesh();
    case "wedge":
      return wedgeMesh(axis);
    case "pyramid":
      return pyramidMesh(axis);
    case "cutout": {
      const o = cleanOutline(s.outline);
      return o ? cutoutMesh(o) : boxMesh();
    }
    default:
      return boxMesh();
  }
}

// ---------- drawing one solid ----------
interface Placed {
  key: string;
  solid: Solid;
  highlight: boolean;
  /** drawn centre (exploded) in mm. */
  center: V;
  /** true bounding box (exploded, before the minimum size) for the painter's order. */
  min: V;
  max: V;
  depth: number;
  drawn: IsoBox;
  bounds: ViewBox;
  points: Pt[];
}

function toWorld(mesh: Mesh, center: Vec3, size: Vec3, scale: number): V[] {
  return mesh.verts.map((v) => [0, 1, 2].map((k) => center[k]! + (v[k]! * size[k]! * scale) / 2) as V);
}

function tone(n: Vec3): IsoFace["tone"] {
  const b = dot(n, LIGHT);
  return b >= 0.75 ? 0 : b >= 0.55 ? 1 : b >= 0.33 ? 2 : b >= 0.1 ? 3 : 4;
}
const faceKind = (n: Vec3): FaceKind => (n[1] >= n[0] && n[1] >= n[2] ? "top" : n[0] >= n[2] ? "right" : "left");

/** The visible faces in drawing order, with creases and silhouette edges, plus the outline of a convex solid. */
function drawMesh(mesh: Mesh, world: readonly V[], center: Vec3): Pick<IsoBox, "faces" | "outline"> {
  const proj = world.map(project);
  const info = mesh.faces.map((idx, i) => {
    const pts = idx.map((k) => world[k]!);
    let n = newell(pts);
    const c = centroid(pts);
    if (mesh.convex && dot(n, sub(c, center)) < 0) n = [-n[0], -n[1], -n[2]];
    return { i, idx, n, depth: i === mesh.front ? Infinity : dot(c, VIEW), visible: dot(n, VIEW) > 1e-4 };
  });
  const order = info.filter((f) => f.visible).sort((a, b) => a.depth - b.depth || a.i - b.i);
  const rank = new Map(order.map((f, r) => [f.i, r]));
  const out: IsoFace[] = order.map((f) => ({ kind: faceKind(f.n), tone: tone(f.n), points: f.idx.map((k) => proj[k]!), creases: [], edges: [] }));
  // each edge once, with the faces on either side
  const sides = new Map<string, { a: number; b: number; faces: number[] }>();
  for (const f of info) {
    for (let j = 0; j < f.idx.length; j++) {
      const a = f.idx[j]!, b = f.idx[(j + 1) % f.idx.length]!;
      const key = a < b ? `${a}-${b}` : `${b}-${a}`;
      const e = sides.get(key) ?? { a: Math.min(a, b), b: Math.max(a, b), faces: [] };
      e.faces.push(f.i);
      sides.set(key, e);
    }
  }
  for (const e of [...sides.values()].sort((p, q) => p.a - q.a || p.b - q.b)) {
    const seg: Seg = [proj[e.a]!, proj[e.b]!];
    if (Math.abs(seg[0][0] - seg[1][0]) < EPS && Math.abs(seg[0][1] - seg[1][1]) < EPS) continue;
    const lit = e.faces.filter((i) => rank.has(i));
    if (lit.length === 0) continue;
    const last = lit.reduce((p, q) => (rank.get(q)! > rank.get(p)! ? q : p));
    const target = out[rank.get(last)!]!;
    if (lit.length < e.faces.length || e.faces.length < 2) {
      if (!mesh.convex) target.edges.push(seg); // silhouette: convex solids draw their hull instead
    } else if (dot(info[e.faces[0]!]!.n, info[e.faces[1]!]!.n) < SMOOTH) {
      target.creases.push(seg);
    }
  }
  return { faces: out, outline: mesh.convex ? convexHull(dedupe(proj)) : null };
}

const dedupe = (pts: readonly Pt[]): Pt[] => [...new Map(pts.map((p) => [`${p[0]},${p[1]}`, p])).values()];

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

/**
 * Painter's order: a topological sort of "must be drawn before" between solids that overlap on screen (as drawn),
 * judged on their true bounding boxes, ties by depth.
 */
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
      // a cycle (only with intersecting solids): draw the farthest remaining one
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

/** The face normal (axis, sign) where a new solid's bounding box rests flush on an earlier solid's, or null. */
function contactOf(s: Solid, old: readonly Solid[]): [number, 1 | -1] | null {
  const lo = (x: Solid, k: number) => x.center[k]! - x.size[k]! / 2;
  const hi = (x: Solid, k: number) => x.center[k]! + x.size[k]! / 2;
  const tol = (x: Solid, o: Solid, k: number) => 1e-6 * Math.max(1, x.size[k]!, o.size[k]!);
  const found = new Set<string>();
  for (const o of old) {
    for (let k = 0; k < 3; k++) {
      const others = [0, 1, 2].filter((j) => j !== k);
      if (!others.every((j) => lo(s, j) < hi(o, j) && lo(o, j) < hi(s, j))) continue;
      if (Math.abs(lo(s, k) - hi(o, k)) <= tol(s, o, k)) found.add(`${k}:1`);
      if (Math.abs(hi(s, k) - lo(o, k)) <= tol(s, o, k)) found.add(`${k}:-1`);
    }
  }
  if (found.size !== 1) return null;
  const [k, sign] = [...found][0]!.split(":").map(Number) as [number, 1 | -1];
  return [k, sign];
}

/**
 * The explode offset of each new solid. The manual gives one offset per step; for mirrored copies (two wings on
 * opposite faces) that offset averages out to a sideways-free vector, so each copy is moved out of its own face
 * instead, by the same distance. Anything else uses the step's offset unchanged.
 */
export function explodeOffsets(solids: readonly Solid[], highlight: ReadonlySet<string>, e: Vec3): Map<Solid, Vec3> {
  const out = new Map<Solid, Vec3>();
  const lit = solids.filter((s) => highlight.has(s.partId));
  const old = solids.filter((s) => !highlight.has(s.partId));
  const contacts = lit.map((s) => contactOf(s, old));
  const mag = Math.hypot(...e);
  const mirrored =
    mag > EPS && contacts.every((c) => c !== null) && contacts.some((c) => contacts.some((d) => d![0] === c![0] && d![1] === -c![1]));
  lit.forEach((s, i) => {
    const c = contacts[i];
    if (!mirrored || !c) return out.set(s, e);
    out.set(s, [0, 1, 2].map((k) => (k === c[0] ? c[1] * mag : 0)) as unknown as Vec3);
  });
  return out;
}

export function isoScene(solids: readonly Solid[], opts: IsoOptions = {}): IsoScene {
  const hl = new Set(opts.highlight ?? []);
  const step: Vec3 = opts.explode ?? [0, 0, 0];
  const exploding = step.some((v) => Math.abs(v) > EPS);
  const minSize = Math.max(0, opts.minSize ?? MIN_SIZE);
  const offsets = exploding ? explodeOffsets(solids, hl, step) : new Map<Solid, Vec3>();
  const offsetOf = (s: Solid): Vec3 => offsets.get(s) ?? [0, 0, 0];
  // The camera turn. Everything after this point works in the turned frame, where the viewer is at +∞ on every axis.
  const yaw = ((opts.yaw ?? 0) * Math.PI) / 180;
  const [cy, sy] = [Math.cos(yaw), Math.sin(yaw)];
  const turn = (p: Vec3): V => (yaw === 0 ? [p[0], p[1], p[2]] : [p[0] * cy + p[2] * sy, p[1], -p[0] * sy + p[2] * cy]);
  const turnedBox = (center: V, half: V): [V, V] => {
    const corners = [-1, 1].flatMap((a) => [-1, 1].flatMap((b) => [-1, 1].map((c) => turn([center[0] + a * half[0], center[1] + b * half[1], center[2] + c * half[2]]))));
    return [[0, 1, 2].map((k) => Math.min(...corners.map((q) => q[k]!))) as V, [0, 1, 2].map((k) => Math.max(...corners.map((q) => q[k]!))) as V];
  };

  // 1. true-size placement
  const base = solids.map((s) => {
    const highlight = hl.has(s.partId);
    const e = offsetOf(s);
    const center: V = highlight ? [s.center[0] + e[0], s.center[1] + e[1], s.center[2] + e[2]] : [...s.center];
    const mesh = meshOf(s);
    const half: V = [s.size[0] / 2, s.size[1] / 2, s.size[2] / 2];
    const trueBounds = boundsOf(toWorld(mesh, center, s.size, 1).map((p) => project(turn(p))));
    const [min, max] = turnedBox(center, half);
    return { s, highlight, center, mesh, min, max, trueBounds };
  });

  // 2. the minimum drawn size, relative to the whole true-size drawing
  const whole = base.length ? boundsOf(base.flatMap((b) => [[b.trueBounds.x, b.trueBounds.y], [b.trueBounds.x + b.trueBounds.w, b.trueBounds.y + b.trueBounds.h]] as Pt[])) : null;
  const target = whole ? minSize * Math.max(whole.w, whole.h) : 0;

  const placed: Placed[] = base.map((b) => {
    const side = Math.max(b.trueBounds.w, b.trueBounds.h);
    const scale = side > EPS && side < target ? target / side : 1;
    const world = toWorld(b.mesh, b.center, b.s.size, scale).map(turn);
    const center = turn(b.center);
    const { faces, outline } = drawMesh(b.mesh, world, center);
    const points = world.map(project);
    const key = `${b.s.partId}#${b.s.copy}`;
    return {
      key,
      solid: b.s,
      highlight: b.highlight,
      center: b.center,
      min: b.min,
      max: b.max,
      depth: center[0] + center[1] + center[2],
      drawn: { key, partId: b.s.partId, copy: b.s.copy, kind: b.mesh.kind, highlight: b.highlight, faces, outline, scale: round(scale) },
      bounds: boundsOf(points),
      points,
    };
  });
  const ordered = paintOrder(placed);

  const rawArrows: { key: string; from: Pt; to: Pt }[] = [];
  if (exploding) {
    for (const b of placed) {
      if (!b.highlight) continue;
      const s = b.solid;
      const e = offsetOf(s);
      if (!e.some((v) => Math.abs(v) > EPS)) continue;
      // f scales e to the final box's face in the explode direction; the arrow ends on the opposite face (where it attaches)
      let f = Infinity;
      for (let k = 0; k < 3; k++) if (Math.abs(e[k]!) > EPS) f = Math.min(f, s.size[k]! / 2 / Math.abs(e[k]!));
      const slot: Vec3 = [s.center[0] - e[0] * f, s.center[1] - e[1] * f, s.center[2] - e[2] * f];
      const start = project(turn(b.center));
      const end = project(turn(slot));
      const t = exitParam(start, end, convexHull(dedupe(b.points)));
      if (t >= 1 - EPS) continue; // the slot is hidden inside the floating solid: no room for an arrow
      const from: Pt = [round(start[0] + (end[0] - start[0]) * t), round(start[1] + (end[1] - start[1]) * t)];
      rawArrows.push({ key: b.key, from, to: end });
    }
  }

  const all: Pt[] = [...placed.flatMap((b) => b.points), ...rawArrows.flatMap((a) => [a.from, a.to])];
  const viewBox = fit(all, opts.padding ?? 0.08);
  const unit = round(Math.max(viewBox.w, viewBox.h) / 100);
  const arrows = rawArrows.map((a) => ({ ...a, head: arrowHead(a.from, a.to, unit * 3.2) }));
  const lit = placed.filter((b) => b.highlight);
  return {
    boxes: ordered.map((b) => b.drawn),
    arrows,
    viewBox,
    highlightBounds: lit.length ? boundsOf(lit.flatMap((b) => b.points)) : null,
    highlightCount: lit.length,
    unit,
  };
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
