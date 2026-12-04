import { distance, sides, type Vec2 } from "../geometry";
import type { Edge, Face, Net, NetSpec } from "../types";
import { ATTACH_LABEL, fromUnfolding, normalise, tabPoly, type Pieces } from "./build";
import { boxUnfolding, hexprismUnfolding, pyramidUnfolding, triprismUnfolding } from "./shapes";

export const BASE_JOIN = "base";

/** Which way a net glues to its parent: by one of its faces, or, for a flat cut-out, by a tab on one side of its outline. */
export type Attach = { face: string } | { side: number };

function cutoutPieces(outline: Vec2[], tabDepth: number, attach: Attach): Pieces {
  const face: Face = { id: "front", poly: outline, front: true };
  const ss = sides(outline);
  if ("face" in attach) {
    return { faces: [face], edges: ss.map(([a, b]) => ({ a, b, kind: "cut" })), tabs: [], attach: { join: "front", label: ATTACH_LABEL } };
  }
  const base = attach.side;
  const edges: Edge[] = ss.map(([a, b], i) => (i === base ? { a, b, kind: "cut", join: BASE_JOIN } : { a, b, kind: "cut" }));
  const [a, b] = ss[base]!;
  return {
    faces: [face],
    edges,
    tabs: [{ poly: tabPoly([face], a, b, tabDepth), join: BASE_JOIN, label: "" }],
    attach: { join: BASE_JOIN, label: ATTACH_LABEL },
  };
}

function pieces(spec: NetSpec, tabDepth: number, attach: Attach): Pieces {
  switch (spec.shape) {
    case "box":
      return fromUnfolding(boxUnfolding(spec.w, spec.h, spec.d), tabDepth);
    case "pyramid":
      return fromUnfolding(pyramidUnfolding(spec.base, spec.height), tabDepth);
    case "triprism":
      return fromUnfolding(triprismUnfolding(spec.base, spec.height, spec.length), tabDepth);
    case "hexprism":
      return fromUnfolding(hexprismUnfolding(spec.width, spec.depth, spec.length, spec.lying), tabDepth);
    case "cutout":
      return cutoutPieces(spec.outline, tabDepth, attach);
  }
}

const LOWEST_SIDE: Attach = { side: -1 };

/** The side of an outline that faces most nearly down the page, the longer on a tie. */
export function lowestSide(outline: readonly Vec2[]): number {
  const ss = sides(outline);
  const down = ([a, b]: [Vec2, Vec2]) => (a.x - b.x) / distance(a, b);
  return ss.reduce((best, s, i) => {
    const gain = down(s) - down(ss[best]!);
    return gain > 1e-9 || (gain > -1e-9 && distance(...s) > distance(...ss[best]!)) ? i : best;
  }, 0);
}

/**
 * The net for a solid. `attach` names what glues it to its parent; left out, a fold net glues by its
 * unfolding's own face and a cut-out by a tab on its lowest side.
 */
export function buildNet(partId: string, spec: NetSpec, tabDepth: number, mmPerPx: number, attach: Attach = LOWEST_SIDE): Net {
  const glue = spec.shape === "cutout" && "side" in attach && attach.side < 0 ? { side: lowestSide(spec.outline) } : attach;
  const built = pieces(spec, tabDepth, glue);
  const faces = spec.shape === "hexprism" && spec.facing ? built.faces.map((f) => (f.id === "top" ? { ...f, front: true } : { id: f.id, poly: f.poly })) : built.faces;
  const own = spec.shape !== "cutout" && "face" in glue ? { join: glue.face, label: ATTACH_LABEL } : built.attach;
  return normalise({ partId, spec, mmPerPx, ...built, faces, attach: own });
}
