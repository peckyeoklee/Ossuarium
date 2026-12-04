export type Vec2 = { x: number; y: number };
export type Vec3 = { x: number; y: number; z: number };
export type Box = { x: number; y: number; w: number; h: number };

const EPS = 1e-6;

export const vec = (x: number, y: number): Vec2 => ({ x, y });
export const add = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x + b.x, y: a.y + b.y });
export const sub = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x - b.x, y: a.y - b.y });
export const scale = (a: Vec2, k: number): Vec2 => ({ x: a.x * k, y: a.y * k });
export const dot = (a: Vec2, b: Vec2): number => a.x * b.x + a.y * b.y;
export const cross = (a: Vec2, b: Vec2): number => a.x * b.y - a.y * b.x;
export const length = (a: Vec2): number => Math.hypot(a.x, a.y);
export const distance = (a: Vec2, b: Vec2): number => length(sub(a, b));
export const near = (a: Vec2, b: Vec2, eps = EPS): boolean => distance(a, b) <= eps;
export const unit = (a: Vec2): Vec2 => scale(a, 1 / length(a));
export const rotate90 = (a: Vec2): Vec2 => ({ x: -a.y, y: a.x });

export const v3 = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
export const add3 = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });

export function normal3(poly: readonly Vec3[]): Vec3 {
  return poly.reduce((n, p, i) => {
    const q = poly[(i + 1) % poly.length]!;
    return add3(n, v3((p.y - q.y) * (p.z + q.z), (p.z - q.z) * (p.x + q.x), (p.x - q.x) * (p.y + q.y)));
  }, v3(0, 0, 0));
}

export const contains = (outer: Box, inner: Box) =>
  inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.w <= outer.x + outer.w && inner.y + inner.h <= outer.y + outer.h;

export function sides(poly: readonly Vec2[]): [Vec2, Vec2][] {
  return poly.map((p, i) => [p, poly[(i + 1) % poly.length]!]);
}

export function signedArea(poly: readonly Vec2[]): number {
  return sides(poly).reduce((s, [a, b]) => s + cross(a, b), 0) / 2;
}

export const area = (poly: readonly Vec2[]): number => Math.abs(signedArea(poly));

export function bounds(points: readonly Vec2[]): Box {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

export function centroid(poly: readonly Vec2[]): Vec2 {
  return scale(poly.reduce(add, vec(0, 0)), 1 / poly.length);
}

export function convexHull(points: readonly Vec2[]): Vec2[] {
  const ps = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  // relative to the two arms, so points that are collinear up to rounding drop out wherever the drawing sits on the page
  const turn = (o: Vec2, a: Vec2, b: Vec2) => {
    const [u, w] = [sub(a, o), sub(b, o)];
    return cross(u, w) - 1e-7 * length(u) * length(w);
  };
  const chain = (list: Vec2[]) =>
    list.reduce<Vec2[]>((h, p) => {
      while (h.length >= 2 && turn(h[h.length - 2]!, h[h.length - 1]!, p) <= 0) h.pop();
      h.push(p);
      return h;
    }, []);
  const lower = chain(ps);
  const upper = chain([...ps].reverse());
  const hull = [...lower.slice(0, -1), ...upper.slice(0, -1)];
  return hull.length > 0 ? hull : ps.slice(0, 1);
}

export function interiorAngle(poly: readonly Vec2[], i: number): number {
  const n = poly.length;
  const p = poly[i]!;
  const toPrev = sub(poly[(i + n - 1) % n]!, p);
  const toNext = sub(poly[(i + 1) % n]!, p);
  return Math.acos(Math.max(-1, Math.min(1, dot(toPrev, toNext) / (length(toPrev) * length(toNext)))));
}

function project(poly: readonly Vec2[], axis: Vec2): [number, number] {
  const ds = poly.map((p) => dot(p, axis));
  return [Math.min(...ds), Math.max(...ds)];
}

export function overlaps(a: readonly Vec2[], b: readonly Vec2[]): boolean {
  const axes = [...sides(a), ...sides(b)].map(([p, q]) => unit(rotate90(sub(q, p))));
  return axes.every((axis) => {
    const [minA, maxA] = project(a, axis);
    const [minB, maxB] = project(b, axis);
    return Math.min(maxA, maxB) - Math.max(minA, minB) > EPS;
  });
}

function closestOnSegment(p: Vec2, a: Vec2, b: Vec2): Vec2 {
  const ab = sub(b, a);
  const len2 = dot(ab, ab);
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, dot(sub(p, a), ab) / len2));
  return add(a, scale(ab, t));
}

const pointSegmentDistance = (p: Vec2, a: Vec2, b: Vec2): number => distance(p, closestOnSegment(p, a, b));

export function separation(a: readonly Vec2[], b: readonly Vec2[]): Vec2 {
  if (overlaps(a, b)) return vec(0, 0);
  const gaps = [
    ...a.flatMap((p) => sides(b).map(([q, r]) => sub(closestOnSegment(p, q, r), p))),
    ...b.flatMap((p) => sides(a).map(([q, r]) => sub(p, closestOnSegment(p, q, r)))),
  ];
  return gaps.reduce((best, g) => (length(g) < length(best) ? g : best));
}

function segmentsCross(a1: Vec2, a2: Vec2, b1: Vec2, b2: Vec2): boolean {
  const d1 = cross(sub(a2, a1), sub(b1, a1));
  const d2 = cross(sub(a2, a1), sub(b2, a1));
  const d3 = cross(sub(b2, b1), sub(a1, b1));
  const d4 = cross(sub(b2, b1), sub(a2, b1));
  return d1 * d2 < 0 && d3 * d4 < 0;
}

export function segmentDistance(a1: Vec2, a2: Vec2, b1: Vec2, b2: Vec2): number {
  if (segmentsCross(a1, a2, b1, b2)) return 0;
  return Math.min(
    pointSegmentDistance(a1, b1, b2),
    pointSegmentDistance(a2, b1, b2),
    pointSegmentDistance(b1, a1, a2),
    pointSegmentDistance(b2, a1, a2),
  );
}

function rayHit(p: Vec2, dir: Vec2, poly: readonly Vec2[]): number[] {
  return sides(poly).flatMap(([q, r]) => {
    const edge = sub(r, q);
    const denom = cross(dir, edge);
    if (Math.abs(denom) < EPS) return [];
    const t = cross(sub(q, p), edge) / denom;
    const u = cross(sub(q, p), dir) / denom;
    return t >= -EPS && u >= -EPS && u <= 1 + EPS ? [Math.max(0, t)] : [];
  });
}

export function slide(a: readonly Vec2[], b: readonly Vec2[], dir: Vec2): Vec2 | null {
  if (overlaps(a, b)) return vec(0, 0);
  const d = unit(dir);
  const hits = [...a.flatMap((p) => rayHit(p, d, b)), ...b.flatMap((p) => rayHit(p, scale(d, -1), a))];
  return hits.length > 0 ? scale(d, Math.min(...hits)) : null;
}

export function simplifyConvex(poly: readonly Vec2[], minSide: number): Vec2[] {
  let out = [...poly];
  const sideLength = (i: number) => distance(out[i]!, out[(i + 1) % out.length]!);
  const loss = (i: number) => {
    const n = out.length;
    return area([out[(i + n - 1) % n]!, out[i]!, out[(i + 1) % n]!]);
  };
  while (out.length > 3) {
    const shortest = out.map((_, i) => i).reduce((s, i) => (sideLength(i) < sideLength(s) ? i : s), 0);
    if (sideLength(shortest) >= minSide) break;
    const other = (shortest + 1) % out.length;
    const drop = loss(other) < loss(shortest) ? other : shortest;
    out = out.filter((_, i) => i !== drop);
  }
  return out;
}

export function insideConvex(p: Vec2, poly: readonly Vec2[]): boolean {
  const turns = sides(poly).map(([a, b]) => cross(sub(b, a), sub(p, a)));
  return turns.every((t) => t >= -EPS) || turns.every((t) => t <= EPS);
}

/** A filled polygon's area centroid and long axis: the angle (rad, in [0, π)) and how much longer it is than wide. */
export function axisOf(poly: readonly Vec2[]): { centre: Vec2; angle: number; aspect: number } {
  const o = poly[0]!;
  let a = 0;
  let cx = 0;
  let cy = 0;
  let xx = 0;
  let yy = 0;
  let xy = 0;
  for (const [p0, q0] of sides(poly)) {
    const p = sub(p0, o);
    const q = sub(q0, o);
    const c = cross(p, q);
    a += c / 2;
    cx += ((p.x + q.x) * c) / 6;
    cy += ((p.y + q.y) * c) / 6;
    xx += ((p.x * p.x + p.x * q.x + q.x * q.x) * c) / 12;
    yy += ((p.y * p.y + p.y * q.y + q.y * q.y) * c) / 12;
    xy += ((p.x * q.y + 2 * p.x * p.y + 2 * q.x * q.y + q.x * p.y) * c) / 24;
  }
  if (Math.abs(a) < EPS) {
    const b = bounds(poly);
    return { centre: vec(b.x + b.w / 2, b.y + b.h / 2), angle: b.w >= b.h ? 0 : Math.PI / 2, aspect: Infinity };
  }
  const m = vec(cx / a, cy / a);
  const sxx = xx / a - m.x * m.x;
  const syy = yy / a - m.y * m.y;
  const sxy = xy / a - m.x * m.y;
  const angle = 0.5 * Math.atan2(2 * sxy, sxx - syy);
  const spread = Math.hypot((sxx - syy) / 2, sxy);
  const big = (sxx + syy) / 2 + spread;
  const small = Math.max((sxx + syy) / 2 - spread, EPS * EPS);
  return { centre: add(m, o), angle: (angle + Math.PI) % Math.PI, aspect: Math.sqrt(big / small) };
}

/** A polygon's extent along the direction at `angle` and across it, and the middle of that oriented box. */
export function orientedBox(poly: readonly Vec2[], angle: number): { long: number; across: number; centre: Vec2 } {
  const u = vec(Math.cos(angle), Math.sin(angle));
  const v = rotate90(u);
  const [a0, a1] = project(poly, u);
  const [b0, b1] = project(poly, v);
  return { long: a1 - a0, across: b1 - b0, centre: add(scale(u, (a0 + a1) / 2), scale(v, (b0 + b1) / 2)) };
}

export const sub3 = (a: Vec3, b: Vec3): Vec3 => v3(a.x - b.x, a.y - b.y, a.z - b.z);
export const scale3 = (a: Vec3, k: number): Vec3 => v3(a.x * k, a.y * k, a.z * k);
export const dot3 = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;
export const cross3 = (a: Vec3, b: Vec3): Vec3 => v3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);

/** Turns a point about the z axis by `angle` radians, x towards y. */
export const turnZ = (p: Vec3, angle: number): Vec3 =>
  v3(p.x * Math.cos(angle) - p.y * Math.sin(angle), p.x * Math.sin(angle) + p.y * Math.cos(angle), p.z);

/** Unit vectors along the given ones, each direction once whichever way it points. */
function directions(vs: readonly Vec3[]): Vec3[] {
  const seen = new Map<string, Vec3>();
  for (const v of vs) {
    const len = Math.sqrt(dot3(v, v));
    if (len <= 1e-9) continue;
    const u = scale3(v, 1 / len);
    const flip = u.x < -1e-9 || (Math.abs(u.x) <= 1e-9 && (u.y < -1e-9 || (Math.abs(u.y) <= 1e-9 && u.z < 0)));
    const w = flip ? scale3(u, -1) : u;
    const key = `${Math.round(w.x * 1e6)},${Math.round(w.y * 1e6)},${Math.round(w.z * 1e6)}`;
    if (!seen.has(key)) seen.set(key, w);
  }
  return [...seen.values()];
}

/** The moves `t` along `u` for which convex solid `a + t·u` meets convex solid `b` (faces as polygons), or null when it never does. */
export function meeting3(a: readonly (readonly Vec3[])[], b: readonly (readonly Vec3[])[], u: Vec3): [number, number] | null {
  const ea = directions(a.flatMap((f) => f.map((p, i) => sub3(f[(i + 1) % f.length]!, p))));
  const eb = directions(b.flatMap((f) => f.map((p, i) => sub3(f[(i + 1) % f.length]!, p))));
  const normals = directions([...a, ...b].map((f) => normal3(f)));
  const axes = directions([
    ...normals,
    ...ea.flatMap((e) => eb.map((f) => cross3(e, f))),
    ...normals.flatMap((n) => [...ea, ...eb].map((e) => cross3(n, e))),
  ]);
  const va = a.flat();
  const vb = b.flat();
  let lo = -Infinity;
  let hi = Infinity;
  for (const n of axes) {
    const pa = va.map((p) => dot3(p, n));
    const pb = vb.map((p) => dot3(p, n));
    const [a0, a1, b0, b1] = [Math.min(...pa), Math.max(...pa), Math.min(...pb), Math.max(...pb)];
    const k = dot3(u, n);
    if (Math.abs(k) < 1e-9) {
      if (a1 < b0 - 1e-7 || b1 < a0 - 1e-7) return null;
      continue;
    }
    const [t0, t1] = k > 0 ? [(b0 - a1) / k, (b1 - a0) / k] : [(b1 - a0) / k, (b0 - a1) / k];
    lo = Math.max(lo, t0);
    hi = Math.min(hi, t1);
  }
  return lo <= hi + 1e-9 ? [lo, hi] : null;
}

function rayToEdge(poly: readonly Vec2[], from: Vec2, dir: Vec2): number {
  const hits = sides(poly).flatMap(([q, r]) => {
    const edge = sub(r, q);
    const denom = cross(dir, edge);
    if (Math.abs(denom) < EPS) return [];
    const t = cross(sub(q, from), edge) / denom;
    const u = cross(sub(q, from), dir) / denom;
    return t > 0 && u >= -EPS && u <= 1 + EPS ? [t] : [];
  });
  return hits.length > 0 ? Math.max(...hits) : 0;
}

/**
 * The outline halfway between two convex outlines laid over each other by their area centroids: along
 * every ray from the middle, the mean of the two edges' distances. Its convex hull, about the origin.
 */
export function meanOutline(a: readonly Vec2[], b: readonly Vec2[], rays = 72): Vec2[] {
  const [ca, cb] = [axisOf(a).centre, axisOf(b).centre];
  return convexHull(
    Array.from({ length: rays }, (_, i) => {
      const t = (2 * Math.PI * i) / rays;
      const dir = vec(Math.cos(t), Math.sin(t));
      return scale(dir, (rayToEdge(a, ca, dir) + rayToEdge(b, cb, dir)) / 2);
    }),
  );
}
