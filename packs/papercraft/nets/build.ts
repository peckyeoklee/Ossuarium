import { add, distance, interiorAngle, near, scale, sides, sub, unit, vec, type Vec2 } from "../geometry";
import type { Edge, Face, Net, Shape, Tab } from "../types";

export interface SideRef {
  face: string;
  side: number;
}

export interface Unfolding {
  shape: Shape;
  faces: Face[];
  cuts: { tab: SideRef; mate: SideRef }[];
  attach: string;
}

export const ATTACH_LABEL = "glue to monster";
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export const rect = (id: string, x: number, y: number, w: number, h: number): Face => ({
  id,
  poly: [vec(x, y), vec(x + w, y), vec(x + w, y + h), vec(x, y + h)],
});

export const side = (face: string, n: number): SideRef => ({ face, side: n });

function wedge(faces: readonly Face[], p: Vec2): number {
  const taken = faces.reduce(
    (sum, f) => sum + f.poly.reduce((s, q, i) => (near(q, p) ? s + interiorAngle(f.poly, i) : s), 0),
    0,
  );
  return 2 * Math.PI - taken;
}

export function tabPoly(faces: readonly Face[], a: Vec2, b: Vec2, depth: number): Vec2[] {
  const slant = (p: Vec2) => Math.min(Math.PI / 4, 0.45 * wedge(faces, p));
  const ca = 1 / Math.tan(slant(a));
  const cb = 1 / Math.tan(slant(b));
  const len = distance(a, b);
  const d = Math.min(depth, (0.8 * len) / (ca + cb));
  const u = unit(sub(b, a));
  const out = scale(vec(u.y, -u.x), d);
  return [b, a, add(add(a, scale(u, d * ca)), out), add(sub(b, scale(u, d * cb)), out)];
}

function folds(faces: readonly Face[]): [Vec2, Vec2][] {
  return faces.flatMap((f, i) =>
    sides(f.poly).filter(([a, b]) =>
      faces.slice(i + 1).some((g) => sides(g.poly).some(([c, d]) => near(a, d) && near(b, c))),
    ),
  );
}

export function normalise(net: Omit<Net, "bbox">): Net {
  const points = [...net.faces.flatMap((f) => f.poly), ...net.tabs.flatMap((t) => t.poly)];
  const min = vec(Math.min(...points.map((p) => p.x)), Math.min(...points.map((p) => p.y)));
  const move = (p: Vec2) => sub(p, min);
  return {
    ...net,
    faces: net.faces.map((f) => ({ ...f, poly: f.poly.map(move) })),
    edges: net.edges.map((e) => ({ ...e, a: move(e.a), b: move(e.b) })),
    tabs: net.tabs.map((t) => ({ ...t, poly: t.poly.map(move) })),
    bbox: {
      w: Math.max(...points.map((p) => p.x)) - min.x,
      h: Math.max(...points.map((p) => p.y)) - min.y,
    },
  };
}

export function fromUnfolding(partId: string, u: Unfolding, tabDepth: number): Net {
  const byId = new Map(u.faces.map((f) => [f.id, f]));
  const sideOf = (r: SideRef): [Vec2, Vec2] => sides(byId.get(r.face)!.poly)[r.side]!;
  const foldEdges: Edge[] = folds(u.faces).map(([a, b], i) => ({ a, b, kind: "fold", join: `j${i + 1}` }));
  const cuts = u.cuts.map((c, i) => {
    const join = `j${foldEdges.length + i + 1}`;
    const [a, b] = sideOf(c.tab);
    const [ma, mb] = sideOf(c.mate);
    const edges: Edge[] = [
      { a, b, kind: "cut", join },
      { a: ma, b: mb, kind: "cut", join },
    ];
    const tab: Tab = { poly: tabPoly(u.faces, a, b, tabDepth), join, label: LETTERS[i]! };
    return { edges, tab };
  });
  return normalise({
    partId,
    shape: u.shape,
    faces: u.faces,
    edges: [...foldEdges, ...cuts.flatMap((c) => c.edges)],
    tabs: cuts.map((c) => c.tab),
    attach: { join: u.attach, label: ATTACH_LABEL },
  });
}
