// Flat geometry for comparing a model with the drawing: hulls, corner counts, filled masks and their moments.
// Points use the drawing's axes (y down); callers flip a model's y before they get here.

export interface Pt {
  x: number;
  y: number;
}

const cross = (o: Pt, a: Pt, b: Pt) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

export function hull(points: readonly Pt[]): Pt[] {
  const ps = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const chain = (list: Pt[]) =>
    list.reduce<Pt[]>((h, p) => {
      while (h.length >= 2 && cross(h[h.length - 2]!, h[h.length - 1]!, p) <= 1e-9) h.pop();
      h.push(p);
      return h;
    }, []);
  const lower = chain(ps);
  const upper = chain([...ps].reverse());
  const out = [...lower.slice(0, -1), ...upper.slice(0, -1)];
  return out.length > 0 ? out : ps.slice(0, 1);
}

/** How many corners a convex outline has: vertices where it turns by at least `minTurnDeg`. */
export function corners(outline: readonly Pt[], minTurnDeg = 8): number {
  let ring = [...outline];
  for (let dropped = true; dropped && ring.length > 3; ) {
    dropped = false;
    for (let i = 0; i < ring.length; i++) {
      const a = ring[(i + ring.length - 1) % ring.length]!;
      const p = ring[i]!;
      const b = ring[(i + 1) % ring.length]!;
      const turn = Math.abs(Math.atan2(cross(a, p, b), (p.x - a.x) * (b.x - p.x) + (p.y - a.y) * (b.y - p.y)));
      if ((turn * 180) / Math.PI < minTurnDeg) {
        ring = ring.filter((_, k) => k !== i);
        dropped = true;
        break;
      }
    }
  }
  return ring.length;
}

/** Square cells laid over a region; a mask is one byte per cell, row by row. */
export interface Grid {
  x0: number;
  y0: number;
  cell: number;
  cols: number;
  rows: number;
}

export function gridAround(points: readonly Pt[], cellsAcross = 200): Grid {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const cell = Math.max(x1 - x0, y1 - y0, 1e-6) / cellsAcross;
  return { x0: x0 - 2 * cell, y0: y0 - 2 * cell, cell, cols: Math.ceil((x1 - x0) / cell) + 4, rows: Math.ceil((y1 - y0) / cell) + 4 };
}

/** Fills each polygon by the nonzero rule at cell centres, and inks each open line one cell wide. */
export function paint(grid: Grid, polygons: readonly (readonly Pt[])[], lines: readonly (readonly Pt[])[] = []): Uint8Array {
  const { x0, y0, cell, cols, rows } = grid;
  const mask = new Uint8Array(cols * rows);
  for (const poly of polygons) {
    if (poly.length < 3) continue;
    for (let r = 0; r < rows; r++) {
      const y = y0 + (r + 0.5) * cell;
      const hits: { x: number; dir: number }[] = [];
      poly.forEach((a, i) => {
        const b = poly[(i + 1) % poly.length]!;
        if ((a.y <= y) !== (b.y <= y)) hits.push({ x: a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x), dir: a.y < b.y ? 1 : -1 });
      });
      hits.sort((p, q) => p.x - q.x);
      let winding = 0;
      hits.forEach((h, i) => {
        winding += h.dir;
        const next = hits[i + 1];
        if (winding === 0 || !next) return;
        const from = Math.max(0, Math.ceil((h.x - x0) / cell - 0.5));
        const to = Math.min(cols - 1, Math.floor((next.x - x0) / cell - 0.5));
        for (let c = from; c <= to; c++) mask[r * cols + c] = 1;
      });
    }
  }
  const ink = (p: Pt) => {
    const c = Math.floor((p.x - x0) / cell);
    const r = Math.floor((p.y - y0) / cell);
    if (c >= 0 && c < cols && r >= 0 && r < rows) mask[r * cols + c] = 1;
  };
  for (const line of lines) {
    line.forEach((a, i) => {
      const b = line[i + 1] ?? a;
      const steps = Math.max(1, Math.ceil((2 * Math.hypot(b.x - a.x, b.y - a.y)) / cell));
      for (let k = 0; k <= steps; k++) ink({ x: a.x + ((b.x - a.x) * k) / steps, y: a.y + ((b.y - a.y) * k) / steps });
    });
  }
  return mask;
}

export function iou(a: Uint8Array, b: Uint8Array): number {
  let both = 0;
  let either = 0;
  a.forEach((v, i) => {
    both += v & b[i]!;
    either += v | b[i]!;
  });
  return either === 0 ? 0 : both / either;
}

export interface Moments {
  area: number;
  centre: Pt;
  /** Long side over short side of the filled shape's equivalent ellipse. */
  aspect: number;
  /** The long axis's direction in radians, from +x towards +y, in [0, π). */
  angle: number;
}

export function moments(grid: Grid, mask: Uint8Array): Moments {
  const { x0, y0, cell, cols } = grid;
  let n = 0;
  let sx = 0;
  let sy = 0;
  mask.forEach((v, i) => {
    if (!v) return;
    n++;
    sx += x0 + ((i % cols) + 0.5) * cell;
    sy += y0 + (Math.floor(i / cols) + 0.5) * cell;
  });
  const centre = { x: sx / (n || 1), y: sy / (n || 1) };
  let xx = 0;
  let yy = 0;
  let xy = 0;
  mask.forEach((v, i) => {
    if (!v) return;
    const dx = x0 + ((i % cols) + 0.5) * cell - centre.x;
    const dy = y0 + (Math.floor(i / cols) + 0.5) * cell - centre.y;
    xx += dx * dx;
    yy += dy * dy;
    xy += dx * dy;
  });
  const mean = (xx + yy) / 2;
  const spread = Math.hypot((xx - yy) / 2, xy);
  const [major, minor] = [mean + spread, Math.max(mean - spread, 1e-12)];
  const angle = (0.5 * Math.atan2(2 * xy, xx - yy) + Math.PI) % Math.PI;
  return { area: n * cell * cell, centre, aspect: Math.sqrt(major / minor), angle };
}

/** The angle in degrees between two undirected axes. */
export function axisGapDeg(a: number, b: number): number {
  const d = Math.abs(a - b) % Math.PI;
  return (Math.min(d, Math.PI - d) * 180) / Math.PI;
}

const shift = (polys: readonly (readonly Pt[])[], by: Pt, k = 1) => polys.map((p) => p.map((q) => ({ x: (q.x - by.x) * k, y: (q.y - by.y) * k })));

/** Moves and scales a shape so its filled area is 1 and its centre is the origin, keeping its turn. */
export function normalised(polys: readonly (readonly Pt[])[]): Pt[][] {
  const grid = gridAround(polys.flat(), 160);
  const m = moments(grid, paint(grid, polys));
  return shift(polys, m.centre, 1 / Math.sqrt(m.area || 1));
}

/** Overlap of two filled shapes as they stand, on one shared grid. */
export function overlap(a: readonly (readonly Pt[])[], b: readonly (readonly Pt[])[], cellsAcross = 200): number {
  const grid = gridAround([...a.flat(), ...b.flat()], cellsAcross);
  return iou(paint(grid, a), paint(grid, b));
}

function segmentGap(a: Pt, b: Pt, c: Pt, d: Pt): number {
  const crossing = cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0;
  if (crossing) return 0;
  const toSegment = (p: Pt, s: Pt, e: Pt) => {
    const l = (e.x - s.x) ** 2 + (e.y - s.y) ** 2;
    const t = l === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - s.x) * (e.x - s.x) + (p.y - s.y) * (e.y - s.y)) / l));
    return Math.hypot(p.x - s.x - t * (e.x - s.x), p.y - s.y - t * (e.y - s.y));
  };
  return Math.min(toSegment(a, c, d), toSegment(b, c, d), toSegment(c, a, b), toSegment(d, a, b));
}

/** True when `p` is inside a convex polygon, or on its edge. A point or a segment has no inside. */
export function insideConvex(p: Pt, poly: readonly Pt[]): boolean {
  if (poly.length < 3) return false;
  const turns = poly.map((a, i) => cross(a, poly[(i + 1) % poly.length]!, p));
  return turns.every((t) => t >= -1e-9) || turns.every((t) => t <= 1e-9);
}

/** The gap between two convex outlines, any of which may be a single point or a segment; 0 when they overlap. */
export function outlineGap(a: readonly Pt[], b: readonly Pt[]): number {
  if (a.some((p) => insideConvex(p, b)) || b.some((p) => insideConvex(p, a))) return 0;
  const edges = (poly: readonly Pt[]) => poly.map((p, i): [Pt, Pt] => [p, poly[(i + 1) % poly.length]!]);
  return Math.min(...edges(a).flatMap(([p, q]) => edges(b).map(([r, s]) => segmentGap(p, q, r, s))));
}

/** Area of a polygon given in order. */
export const areaOf = (poly: readonly Pt[]) => Math.abs(poly.reduce((s, p, i) => s + cross({ x: 0, y: 0 }, p, poly[(i + 1) % poly.length]!), 0)) / 2;
