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
  const turn = (o: Vec2, a: Vec2, b: Vec2) => cross(sub(a, o), sub(b, o));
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
