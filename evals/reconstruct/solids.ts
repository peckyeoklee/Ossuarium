import type { Vec3 } from "../../packs/papercraft";

type Faces = readonly (readonly Vec3[])[];

const EPS = 1e-9;
const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const add = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
const scale = (a: Vec3, k: number): Vec3 => ({ x: a.x * k, y: a.y * k, z: a.z * k });
const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: Vec3, b: Vec3): Vec3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const len = (a: Vec3) => Math.sqrt(dot(a, a));
const clamp = (v: number) => Math.min(1, Math.max(0, v));

function normal(poly: readonly Vec3[]): Vec3 {
  const n = poly.reduce((s, p, i) => {
    const q = poly[(i + 1) % poly.length]!;
    return add(s, { x: (p.y - q.y) * (p.z + q.z), y: (p.z - q.z) * (p.x + q.x), z: (p.x - q.x) * (p.y + q.y) });
  }, { x: 0, y: 0, z: 0 });
  return scale(n, 1 / (len(n) || 1));
}

const sides = (poly: readonly Vec3[]) => poly.map((p, i): [Vec3, Vec3] => [p, poly[(i + 1) % poly.length]!]);

function pointSegment(p: Vec3, a: Vec3, b: Vec3): number {
  const ab = sub(b, a);
  const t = dot(ab, ab) > EPS ? clamp(dot(sub(p, a), ab) / dot(ab, ab)) : 0;
  return len(sub(p, add(a, scale(ab, t))));
}

function segmentSegment(p1: Vec3, q1: Vec3, p2: Vec3, q2: Vec3): number {
  const d1 = sub(q1, p1);
  const d2 = sub(q2, p2);
  const r = sub(p1, p2);
  const a = dot(d1, d1);
  const e = dot(d2, d2);
  const f = dot(d2, r);
  if (a <= EPS) return pointSegment(p1, p2, q2);
  if (e <= EPS) return pointSegment(p2, p1, q1);
  const b = dot(d1, d2);
  const c = dot(d1, r);
  const denom = a * e - b * b;
  let s = denom > EPS ? clamp((b * f - c * e) / denom) : 0;
  let t = (b * s + f) / e;
  if (t < 0) [t, s] = [0, clamp(-c / a)];
  else if (t > 1) [t, s] = [1, clamp((b - c) / a)];
  return len(sub(add(p1, scale(d1, s)), add(p2, scale(d2, t))));
}

const inPolygon = (x: Vec3, poly: readonly Vec3[], n: Vec3) => sides(poly).every(([a, b]) => dot(cross(sub(b, a), sub(x, a)), n) >= -1e-7);

function pointPolygon(p: Vec3, poly: readonly Vec3[]): number {
  const n = normal(poly);
  const off = dot(sub(p, poly[0]!), n);
  if (inPolygon(sub(p, scale(n, off)), poly, n)) return Math.abs(off);
  return Math.min(...sides(poly).map(([a, b]) => pointSegment(p, a, b)));
}

function crosses([p, q]: [Vec3, Vec3], poly: readonly Vec3[]): boolean {
  const n = normal(poly);
  const dp = dot(sub(p, poly[0]!), n);
  const dq = dot(sub(q, poly[0]!), n);
  if (dp * dq > 0 || Math.abs(dp - dq) < EPS) return false;
  return inPolygon(add(p, scale(sub(q, p), dp / (dp - dq))), poly, n);
}

/** A flat card (two faces) has no inside; anything touching it shows up as a zero point-to-face distance instead. */
const inside = (p: Vec3, faces: Faces) => faces.length > 2 && faces.every((f) => dot(sub(p, f[0]!), normal(f)) <= 1e-7);

/** Shortest distance in mm between two convex solids given by their outward faces; 0 when they overlap. */
export function gapMm(a: Faces, b: Faces): number {
  const va = a.flat();
  const vb = b.flat();
  const ea = a.flatMap(sides);
  const eb = b.flatMap(sides);
  if (va.some((p) => inside(p, b)) || vb.some((p) => inside(p, a))) return 0;
  if (ea.some((e) => b.some((f) => crosses(e, f))) || eb.some((e) => a.some((f) => crosses(e, f)))) return 0;
  return Math.min(
    ...va.flatMap((p) => b.map((f) => pointPolygon(p, f))),
    ...vb.flatMap((p) => a.map((f) => pointPolygon(p, f))),
    ...ea.flatMap(([p, q]) => eb.map(([r, s]) => segmentSegment(p, q, r, s))),
  );
}

export function extent(faces: Faces): { min: Vec3; max: Vec3; centre: Vec3 } {
  const ps = faces.flat();
  const lo = (k: keyof Vec3) => Math.min(...ps.map((p) => p[k]));
  const hi = (k: keyof Vec3) => Math.max(...ps.map((p) => p[k]));
  const min = { x: lo("x"), y: lo("y"), z: lo("z") };
  const max = { x: hi("x"), y: hi("y"), z: hi("z") };
  return { min, max, centre: scale(add(min, max), 0.5) };
}

export const faceNormal = normal;

/** True when `p` lies strictly inside a closed solid. A flat card has no inside. */
export const within = (p: Vec3, faces: Faces) => faces.length > 2 && faces.every((f) => dot(sub(p, f[0]!), normal(f)) < -1e-6);

/** The mean of a solid's corners, which lies inside any convex solid. */
export function centreOf(faces: Faces): Vec3 {
  const corners = new Map(faces.flat().map((p) => [`${p.x},${p.y},${p.z}`, p]));
  return scale([...corners.values()].reduce(add, { x: 0, y: 0, z: 0 }), 1 / corners.size);
}

/** A flat polygon's area and area centroid, from a fan of triangles. */
function massOf(poly: readonly Vec3[]): { area: number; at: Vec3 } {
  const fan = poly.slice(1, -1).map((p, i) => {
    const q = poly[i + 2]!;
    return { area: len(cross(sub(p, poly[0]!), sub(q, poly[0]!))) / 2, at: scale(add(add(poly[0]!, p), q), 1 / 3) };
  });
  const area = fan.reduce((s, t) => s + t.area, 0);
  return { area, at: area > EPS ? scale(fan.reduce((s, t) => add(s, scale(t.at, t.area)), { x: 0, y: 0, z: 0 }), 1 / area) : poly[0]! };
}

/** Paper's centre of mass: every face weighs its area, and a flat card is one sheet though it has two faces. */
export function paperCentre(solids: readonly Faces[]): Vec3 {
  const weighed = solids.flatMap((faces) => faces.map((f) => massOf(f)).map((m) => ({ ...m, area: m.area / (faces.length === 2 ? 2 : 1) })));
  const total = weighed.reduce((s, x) => s + x.area, 0);
  return scale(weighed.reduce((s, x) => add(s, scale(x.at, x.area)), { x: 0, y: 0, z: 0 }), 1 / total);
}

function axesOf(faces: Faces): Vec3[] {
  const normals = faces.map(normal);
  const edges = faces.flatMap(sides).map(([p, q]) => sub(q, p));
  return [...normals, ...edges.flatMap((e) => normals.map((n) => cross(e, n)))];
}

/**
 * How far two convex solids would have to move apart to stop overlapping, in mm; 0 when they only
 * touch or are apart. It is the smallest overlap over the separating-axis candidates: both solids'
 * face normals, the in-plane normals of their edges (so a flat card counts), and every edge-edge cross.
 */
export function penetrationMm(a: Faces, b: Faces): number {
  const edgesOf = (faces: Faces) => faces.flatMap(sides).map(([p, q]) => sub(q, p));
  const crosses = edgesOf(a).flatMap((e) => edgesOf(b).map((f) => cross(e, f)));
  const axes = [...axesOf(a), ...axesOf(b), ...crosses].filter((v) => len(v) > 1e-6).map((v) => scale(v, 1 / len(v)));
  const va = a.flat();
  const vb = b.flat();
  let least = Infinity;
  for (const axis of axes) {
    const pa = va.map((p) => dot(p, axis));
    const pb = vb.map((p) => dot(p, axis));
    const overlap = Math.min(Math.max(...pa) - Math.min(...pb), Math.max(...pb) - Math.min(...pa));
    if (overlap <= 0) return 0;
    least = Math.min(least, overlap);
  }
  return least;
}

/**
 * How far apart two solids' corners are once each is centred on its own box and `a` is mirrored
 * across `axis`: the larger of the two one-way nearest-corner distances, in mm.
 */
export function mirroredGapMm(a: Faces, b: Faces, axis: "x" | "z"): number {
  const corners = (faces: Faces, flip: boolean) => {
    const { centre } = extent(faces);
    return faces.flat().map((p) => {
      const q = sub(p, centre);
      return flip ? { ...q, [axis]: -q[axis] } : q;
    });
  };
  const [pa, pb] = [corners(a, true), corners(b, false)];
  const oneWay = (from: Vec3[], to: Vec3[]) => Math.max(...from.map((p) => Math.min(...to.map((q) => len(sub(p, q))))));
  return Math.max(oneWay(pa, pb), oneWay(pb, pa));
}
