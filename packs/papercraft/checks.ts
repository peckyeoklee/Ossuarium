import { distance, near, overlaps, sides, type Vec2 } from "./geometry";
import type { Edge, Net } from "./types";

export const PRINTABLE = { w: 190, h: 277 };

const same = (e: Pick<Edge, "a" | "b">, a: Vec2, b: Vec2) =>
  (near(e.a, a) && near(e.b, b)) || (near(e.a, b) && near(e.b, a));

function byJoin(edges: readonly Edge[]): Map<string, Edge[]> {
  const out = new Map<string, Edge[]>();
  for (const e of edges) if (e.join !== undefined) out.set(e.join, [...(out.get(e.join) ?? []), e]);
  return out;
}

export function closes(net: Net): boolean {
  const faceSides = net.faces.flatMap((f) => sides(f.poly));
  const sidesCovered = faceSides.every(([a, b]) => net.edges.filter((e) => same(e, a, b)).length === 1);
  const edgesOnFaces = net.edges.every(
    (e) => faceSides.filter(([a, b]) => same(e, a, b)).length === (e.kind === "fold" ? 2 : 1),
  );
  const noOpenEdges = net.spec.shape === "cutout" || net.edges.every((e) => e.join !== undefined);
  const joins = byJoin(net.edges);
  const joinsClose = [...joins].every(([join, edges]) => {
    const tabs = net.tabs.filter((t) => t.join === join);
    const folds = edges.filter((e) => e.kind === "fold");
    const cuts = edges.filter((e) => e.kind === "cut");
    const tabOnCut = tabs.length === 1 && cuts.some((c) => same(c, tabs[0]!.poly[0]!, tabs[0]!.poly[1]!));
    if (join === net.attach.join) return folds.length === 0 && cuts.length === 1 && tabOnCut;
    if (folds.length === 1) return cuts.length === 0 && tabs.length === 0;
    const [c1, c2] = cuts;
    return (
      folds.length === 0 &&
      cuts.length === 2 &&
      tabOnCut &&
      Math.abs(distance(c1!.a, c1!.b) - distance(c2!.a, c2!.b)) < 1e-6
    );
  });
  const tabsJoined = net.tabs.every((t) => joins.has(t.join));
  return sidesCovered && edgesOnFaces && noOpenEdges && joinsClose && tabsJoined;
}

export function overlapFree(net: Net): boolean {
  const pieces = [...net.faces.map((f) => f.poly), ...net.tabs.map((t) => t.poly)];
  return pieces.every((p, i) => pieces.slice(i + 1).every((q) => !overlaps(p, q)));
}

export function fitsSheet(net: Net): boolean {
  const { w, h } = net.bbox;
  return (w <= PRINTABLE.w && h <= PRINTABLE.h) || (h <= PRINTABLE.w && w <= PRINTABLE.h);
}

export function attaches(net: Net): boolean {
  return net.faces.some((f) => f.id === net.attach.join) || net.tabs.some((t) => t.join === net.attach.join);
}
