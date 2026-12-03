// Model: a deterministic box model from the part tree and the pack's shape priors (max 120 lines).
// shortcut: a row of children wider than their parent overhangs it and the touch law reports it; wrap rows when a pack needs that.
// Children sit on the parent's top face, side by side along x. Copies lie side by side along z, centred on the
// parent's mid-plane, so mirror copies are symmetric. Contact is exact by construction (gap 0, law allows 2 mm).
import type { Model, Part, Shape, Shapes, Solid } from "./types";

export class TreeError extends Error {
  constructor(
    readonly partId: string,
    detail: string,
  ) {
    super(`part "${partId}": ${detail}`);
    this.name = "TreeError";
  }
}

/** Exactly one root, every parent exists, no cycle. The error names the offending part. */
export function checkTree(parts: readonly Part[]): void {
  if (parts.length === 0) return;
  const byId = new Map<string, Part>();
  for (const p of parts) {
    if (byId.has(p.id)) throw new TreeError(p.id, "id is not unique");
    byId.set(p.id, p);
  }
  const roots = parts.filter((p) => p.parent === null);
  if (roots.length === 0) throw new TreeError(parts[0]!.id, "no part is the root (every part has a parent)");
  if (roots.length > 1) throw new TreeError(roots[1]!.id, `is a second root; "${roots[0]!.id}" is already the root`);
  for (const p of parts) {
    if (p.parent !== null && !byId.has(p.parent)) throw new TreeError(p.id, `parent "${p.parent}" is not a part`);
    const seen = new Set<string>();
    for (let at: string | null = p.id; at !== null; at = byId.get(at)!.parent) {
      if (seen.has(at)) throw new TreeError(at, "its parents loop back to it");
      seen.add(at);
    }
  }
}

type Anchor = { c: [number, number, number]; s: [number, number, number] };
const DEFAULT_BOX: Shape = { w: 1, h: 1, d: 1 };

export function buildModel(
  parts: readonly Part[],
  priors: Shapes,
  settings: { heightMm: number },
  realise?: (part: Part, solid: Solid) => Solid,
): Model {
  checkTree(parts);
  const shapeOf = (p: Part): Shape | null => (p.shape !== undefined ? p.shape : p.category in priors ? priors[p.category]! : DEFAULT_BOX);
  const childrenOf = (id: string | null): Part[] => parts.filter((p) => p.parent === id);
  // solid-bearing children; a part with no solid hands its children to its own parent's row
  const rowOf = (id: string | null): Part[] =>
    childrenOf(id).flatMap((c) => (shapeOf(c) === null ? rowOf(c.id) : [c]));

  const units: Solid[] = [];
  const lay = (anchor: Anchor, row: Part[]): void => {
    let x = anchor.c[0] - row.reduce((sum, p) => sum + shapeOf(p)!.w, 0) / 2;
    for (const p of row) {
      const { w, h, d } = shapeOf(p)!;
      const cx = x + w / 2;
      const cy = anchor.c[1] + anchor.s[1] / 2 + h / 2;
      for (let i = 0; i < p.copies; i++) {
        units.push({ partId: p.id, copy: i, center: [cx, cy, anchor.c[2] + (i - (p.copies - 1) / 2) * d], size: [w, h, d] });
      }
      x += w;
      lay({ c: [cx, cy, anchor.c[2]], s: [w, h, d * p.copies] }, rowOf(p.id));
    }
  };
  lay({ c: [0, 0, 0], s: [0, 0, 0] }, rowOf(null));

  const top = units.reduce((m, s) => Math.max(m, s.center[1] + s.size[1] / 2), 0);
  const mmPerUnit = top > 0 ? settings.heightMm / top : 1;
  const byId = new Map(parts.map((p) => [p.id, p]));
  const solids = units.map((u) => {
    const scaled: Solid = {
      ...u,
      center: u.center.map((v) => v * mmPerUnit) as Solid["center"],
      size: u.size.map((v) => v * mmPerUnit) as Solid["size"],
    };
    return realise ? realise(byId.get(u.partId)!, scaled) : scaled;
  });
  return { solids, heightMm: top > 0 ? settings.heightMm : 0, mmPerUnit };
}
