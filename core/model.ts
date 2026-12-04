// Model: a deterministic low-poly model from the part tree and the pack's shape priors (max 120 lines).
// shortcut: a row of children wider than their parent's face overhangs it and the touch law reports it; wrap rows when a pack needs that.
// Each child sits flush on its anchor face of the parent (default top; the table is ANCHORS in shapes.ts), at `at`
// or in a row along the face's u axis. Copies lie along z on top and bottom (centred, so they are symmetric), else
// along u; with `mirror` on a side anchor they alternate between the face and its opposite. Contact is exact (gap 0).
import { ANCHORS, boundsOf, copyLayout, faceFor, isSideAnchor, placeAt, primitiveOf, type Vec3 } from "./shapes";
import type { Anchor, Model, Part, Shape, Shapes, Solid } from "./types";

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

type Box = { c: Vec3; s: Vec3 };
const DEFAULT_BOX: Shape = { w: 1, h: 1, d: 1 };

/** The shape a part uses: its own, else its category's prior, else a unit box. null = no solid. */
export const shapeOf = (p: Part, priors: Shapes): Shape | null => (p.shape !== undefined ? p.shape : p.category in priors ? priors[p.category]! : DEFAULT_BOX);

export function buildModel(
  parts: readonly Part[],
  priors: Shapes,
  settings: { heightMm: number },
  realise?: (part: Part, solid: Solid) => Solid,
): Model {
  checkTree(parts);
  const shape = (p: Part) => shapeOf(p, priors);
  const childrenOf = (id: string | null): Part[] => parts.filter((p) => p.parent === id);
  // solid-bearing children; a part with no solid hands its children to its own parent's row
  const rowOf = (id: string | null): Part[] => childrenOf(id).flatMap((c) => (shape(c) === null ? rowOf(c.id) : [c]));

  const units: Solid[] = [];
  // glued: the parent's face that touches the grandparent (null on the ground or for mirrored copies)
  const lay = (box: Box, row: Part[], glued: Anchor | null): void => {
    const cursor = new Map<string, number>(); // next free spot along each face's row
    // mirrored side parts of one category alternate between the face and its opposite, like copies (two drawn wings)
    const twins = (q: Part) => row.filter((r) => r.category === q.category && shape(r)!.mirror);
    const anchorOf = (q: Part): Anchor => {
      const sh = shape(q)!;
      const a = faceFor(sh.anchor ?? "top", glued);
      return sh.mirror && isSideAnchor(a) && twins(q).indexOf(q) % 2 === 1 ? ANCHORS[a].opposite : a;
    };
    for (const p of row) {
      const sh = shape(p)!;
      const anchor = anchorOf(p);
      const { face: f, mirror, along, perFace, size, group } = copyLayout({ ...sh, anchor }, p.copies);
      const centre: Vec3 = [...box.c];
      if (sh.at) {
        centre[f.u] += placeAt(sh.at[0], box.s[f.u] / 2, group[f.u] / 2);
        centre[f.v] += placeAt(sh.at[1], box.s[f.v] / 2, group[f.v] / 2);
      } else {
        const free = row.filter((q) => anchorOf(q) === anchor && !shape(q)!.at);
        const start = cursor.get(anchor) ?? box.c[f.u] - free.reduce((sum, q) => sum + copyLayout({ ...shape(q)!, anchor }, q.copies).group[f.u], 0) / 2;
        centre[f.u] = start + group[f.u] / 2;
        cursor.set(anchor, start + group[f.u]);
      }
      const own: Solid[] = [];
      for (let i = 0; i < p.copies; i++) {
        const sign = mirror && i % 2 === 1 ? -f.sign : f.sign;
        const c: Vec3 = [...centre];
        c[f.axis] = box.c[f.axis] + sign * (box.s[f.axis] / 2 + size[f.axis] / 2);
        c[along] = centre[along] + ((mirror ? Math.floor(i / 2) : i) - (perFace - 1) / 2) * size[along];
        own.push({ partId: p.id, copy: i, center: c, size: [...size], ...primitiveOf(sh, sign !== ANCHORS[sh.anchor ?? "top"].sign && f.axis === 0) });
      }
      units.push(...own);
      lay(boundsOf(own), rowOf(p.id), box.s.every((v) => v === 0) || mirror ? null : f.opposite);
    }
  };
  lay({ c: [0, 0, 0], s: [0, 0, 0] }, rowOf(null), null);

  // Scale the overall vertical extent to heightMm and stand the model on y = 0 (a bottom anchor may hang below the root).
  const top = units.reduce((m, s) => Math.max(m, s.center[1] + s.size[1] / 2), 0);
  const bottom = units.reduce((m, s) => Math.min(m, s.center[1] - s.size[1] / 2), 0);
  const extent = top - bottom;
  const mmPerUnit = extent > 0 ? settings.heightMm / extent : 1;
  const byId = new Map(parts.map((p) => [p.id, p]));
  const solids = units.map((u) => {
    const scaled: Solid = {
      ...u,
      center: u.center.map((v, i) => (i === 1 ? v - bottom : v) * mmPerUnit) as Solid["center"],
      size: u.size.map((v) => v * mmPerUnit) as Solid["size"],
    };
    return realise ? realise(byId.get(u.partId)!, scaled) : scaled;
  });
  return { solids, heightMm: extent > 0 ? settings.heightMm : 0, mmPerUnit };
}
