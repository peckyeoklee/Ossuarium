import type { PaperPart as Part } from "./reading";
import { add3, convexHull, dot3, meeting3, scale3, v3, vec, type Vec3 } from "./geometry";
import { isView, meeting, parentFirst, settle } from "./layout";
import { posed, sizeWith, specFor, towardsParent, type Sized } from "./model";
import { faithfulShape } from "./taxonomy";
import { theme } from "./theme";
import type { PaperBuild } from "./build";
import type { NetSpec, Side, Solid, SolidFace, View } from "./types";

const tint = (category: string) => theme.tokens[`crayon${category[0]!.toUpperCase()}${category.slice(1)}`]!;

const moved = (faces: readonly SolidFace[], by: Vec3): SolidFace[] => faces.map((f) => ({ ...f, poly: f.poly.map((p) => add3(p, by)) }));
const mirroredZ = (faces: readonly SolidFace[]): SolidFace[] =>
  faces.map((f) => ({ ...f, poly: [...f.poly].reverse().map((p) => v3(p.x, p.y, -p.z)) }));
const polys = (faces: readonly SolidFace[]) => faces.map((f) => f.poly);

function extent(faces: readonly SolidFace[]) {
  const ps = faces.flatMap((f) => f.poly);
  const lo = (k: keyof Vec3) => Math.min(...ps.map((p) => p[k]));
  const hi = (k: keyof Vec3) => Math.max(...ps.map((p) => p[k]));
  return { min: v3(lo("x"), lo("y"), lo("z")), max: v3(hi("x"), hi("y"), hi("z")) };
}

const LIFT_MM = 0.5;
const CLEAR_MM = 0.2;
const GLUE_SHARE = 0.1;

const span = (faces: readonly SolidFace[], u: Vec3): [number, number] => {
  const ds = faces.flatMap((f) => f.poly.map((p) => dot3(p, u)));
  return [Math.min(...ds), Math.max(...ds)];
};
const flatOf = (faces: readonly SolidFace[]) => convexHull(faces.flatMap((f) => f.poly.map((p) => vec(p.x, p.y))));
const isCard = (faces: readonly SolidFace[]) => faces.length === 2;

/** A part slid across the picture until its middle is over its parent's box, for a front or back part drawn off it. */
function overParent(faces: SolidFace[], parent: readonly SolidFace[]): SolidFace[] {
  const o = extent(faces);
  const p = extent(parent);
  const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi));
  const mid = (k: "x" | "y") => (o.min[k] + o.max[k]) / 2;
  const inset = (k: "x" | "y") => Math.min((o.max[k] - o.min[k]) / 2, (p.max[k] - p.min[k]) / 4);
  const to = (k: "x" | "y") => clamp(mid(k), p.min[k] + inset(k), p.max[k] - inset(k)) - mid(k);
  return moved(faces, v3(to("x"), to("y"), 0));
}

/** How a part meets its parent: by an edge against a folded parent, or laid over the back or front of it. */
type Mode = "edge" | "behind" | "before";

/**
 * Slides a solid along the glue direction until it just touches its parent's solid, moving across
 * towards the parent's middle only as far as its middle must to clear the parent's edge. A part laid
 * over its parent's back or front overlaps it by a glue margin in the picture and stands off it by the
 * paper's thickness. A part on the front or back slides straight onto that face.
 */
function glue(faces: SolidFace[], parent: readonly SolidFace[], side: Side, mode: Mode): SolidFace[] {
  const u = towardsParent(side);
  if (side === "front" || side === "back") {
    const onto = meeting3(polys(faces), polys(parent), u) ? faces : overParent(faces, parent);
    const hit = meeting3(polys(onto), polys(parent), u);
    return moved(hit ? moved(onto, scale3(u, hit[0])) : onto, scale3(u, -LIFT_MM));
  }
  const across = v3(-u.y, u.x, 0);
  const [b0] = span(parent, u);
  const [c0, c1] = span(parent, across);
  const [d0, d1] = span(faces, across);
  const toMiddle = (c0 + c1) / 2 - (d0 + d1) / 2;
  const way = scale3(across, Math.sign(toMiddle));
  const clearance = (at: SolidFace[]) => {
    const [a0, a1] = span(at, u);
    return (a0 + a1) / 2 - (b0 - CLEAR_MM);
  };
  const lift = (at: SolidFace[], by: number) => moved(at, scale3(u, -by));
  if (mode === "edge") {
    const touch = (s: number) => {
      const start = moved(faces, scale3(way, s));
      const hit = meeting3(polys(start), polys(parent), u);
      return hit ? moved(start, scale3(u, hit[0])) : null;
    };
    const at = settle(touch, clearance, Math.abs(toMiddle), lift);
    if (at && clearance(at) <= 0) return at;
    return glue(faces, parent, side, "behind");
  }
  const u2 = vec(u.x, u.y);
  const own = flatOf(faces);
  const theirs = flatOf(parent);
  const touch = (s: number) => {
    const start = moved(faces, scale3(way, s));
    const hit = meeting(own.map((p) => vec(p.x + way.x * s, p.y + way.y * s)), theirs, u2);
    return hit ? moved(start, scale3(u, hit[0])) : null;
  };
  const at = settle(touch, clearance, Math.abs(toMiddle), lift) ?? faces;
  const [a0, a1] = span(at, u);
  const over = Math.max(0, Math.min(GLUE_SHARE * Math.min(a1 - a0, span(parent, u)[1] - b0), -clearance(at)));
  const laid = moved(at, scale3(u, over));
  const z = mode === "behind" ? extent(parent).min.z - extent(laid).max.z - LIFT_MM : extent(parent).max.z - extent(laid).min.z + LIFT_MM;
  return moved(laid, v3(0, 0, z));
}

interface Built {
  part: Part;
  spec: NetSpec;
  size: Sized;
  /** a bought part's stand-in: the shape it would fold into, so the parts glued to it have something to sit on */
  tier?: string;
}

/**
 * A flat card drawn with its dents: once glued in place (by its convex outline, as the sheets glue it), its two
 * faces are redrawn along the drawn outline, fitted to the same box, so a bat wing keeps its scallops.
 */
function drawnCard(part: Part, faces: SolidFace[]): SolidFace[] {
  const { outline, box } = part.attrs;
  if (!outline || outline.length < 3 || faces.length !== 2) return faces;
  return faces.map((f) => {
    const xs = f.poly.map((p) => p.x);
    const ys = f.poly.map((p) => p.y);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const z = f.poly[0]!.z;
    const pts = outline.map((q) => v3(x0 + ((q.x - box.x) / (box.w || 1)) * (x1 - x0), y1 - ((q.y - box.y) / (box.h || 1)) * (y1 - y0), z));
    // keep the face's winding, so its normal still points the same way
    const signed = pts.reduce((a, p, i) => a + p.x * pts[(i + 1) % pts.length]!.y - pts[(i + 1) % pts.length]!.x * p.y, 0);
    const was = f.poly.reduce((a, p, i) => a + p.x * f.poly[(i + 1) % f.poly.length]!.y - f.poly[(i + 1) % f.poly.length]!.x * p.y, 0);
    return { ...f, poly: Math.sign(signed) === Math.sign(was) ? pts : pts.reverse() };
  });
}

/** The colour of a bought part's stand-in: plain grey, so it reads as "not cut from these sheets". */
export const STAND_IN_TINT = "#c9c4ba";

/** How deep a copy or near/far twin sits off its parent's middle: flush with the parent's sides when both fit, else side by side. */
function offMiddle(own: readonly SolidFace[], parent: readonly SolidFace[]): number {
  const o = extent(own);
  const p = extent(parent);
  const half = (o.max.z - o.min.z) / 2;
  return Math.max((p.max.z - p.min.z) / 2 - half, half);
}

/** Which of a side view's near/far twins is the near one: the one drawn lower down the page. */
const isNear = (part: Part, twin: Part | undefined) => {
  if (!twin) return true;
  const bottom = (p: Part) => p.attrs.box.y + p.attrs.box.h;
  return bottom(part) > bottom(twin) || (bottom(part) === bottom(twin) && part.id < twin.id);
};

/** The solids of a part's nearest built ancestor: a part whose parent was left off glues to the grandparent instead. */
function builtAncestor(part: Part, parts: readonly Part[], placed: ReadonlyMap<string, SolidFace[][]>) {
  for (let id = part.place.parent.value; id !== null; id = parts.find((p) => p.id === id)?.place.parent.value ?? null) {
    const solids = placed.get(id);
    if (solids) return solids;
  }
  return undefined;
}

/**
 * The folded decoration: one solid per made part, glued to its parent as the sheets glue it, plus a grey stand-in
 * for each bought part (in the shape it would fold into), so parts glued onto a bought body or head sit on it
 * instead of floating where they were drawn.
 */
export function previewSolids(build: PaperBuild): Solid[] {
  if (build.made.length === 0) return [];
  const parts = build.parts;
  const view: View = isView(build.frame.view.value) ? build.frame.view.value : "front";
  const mmPerPx = build.made[0]!.net.mmPerPx;
  const sizes = sizeWith(parts, view, mmPerPx);
  const byId = new Map<string, Built>();
  for (const { part, net } of build.made) byId.set(part.id, { part, spec: net.spec, size: sizes.get(part.id)! });
  for (const { part, tier } of build.bought) {
    const size = sizes.get(part.id)!;
    byId.set(part.id, { part, spec: specFor(faithfulShape(part.category, part.attrs.hint), size), size, tier });
  }
  const root = parentFirst(parts).find((p) => byId.has(p.id))!;
  const origin = { x: sizes.get(root.id)!.centre.x + sizes.get(root.id)!.shift.x, y: sizes.get(root.id)!.centre.y + sizes.get(root.id)!.shift.y };
  const placed = new Map<string, SolidFace[][]>();

  for (const part of parentFirst(parts)) {
    const b = byId.get(part.id);
    if (!b) continue;
    const { size, spec } = b;
    const s = mmPerPx;
    const local = posed(spec, size);
    const at = v3((size.centre.x + size.shift.x - origin.x) * s, (origin.y - size.centre.y - size.shift.y) * s, 0);
    const parent = builtAncestor(part, parts, placed)?.[0];
    if (!parent) {
      placed.set(part.id, [moved(local, at)]);
      continue;
    }
    const side = part.place.side.value as Side;
    const p = extent(parent);
    const middle = (p.min.z + p.max.z) / 2;
    const o = extent(local);
    const twin = part.place.twin === null ? undefined : parts.find((q) => q.id === part.place.twin);
    const copies = part.place.copies.value.n;
    const flat = isCard(parent);
    const sideView = view === "side" && (copies > 1 || twin !== undefined);
    const behind: Mode = part.place.layer < 0 || flat ? "behind" : "edge";
    const starts: { z: number; mode: Mode; mirror: boolean }[] =
      side === "front" || side === "back"
        ? [{ z: side === "front" ? p.max.z - o.min.z + 1 : p.min.z - o.max.z - 1, mode: "edge", mirror: false }]
        : sideView && flat
          ? copies > 1
            ? [{ z: 0, mode: "before", mirror: false }, { z: 0, mode: "behind", mirror: true }]
            : [{ z: 0, mode: isNear(part, twin) ? "before" : "behind", mirror: false }]
          : sideView
            ? copies > 1
              ? [{ z: offMiddle(local, parent), mode: "edge", mirror: false }, { z: -offMiddle(local, parent), mode: "edge", mirror: true }]
              : [{ z: isNear(part, twin) ? offMiddle(local, parent) : -offMiddle(local, parent), mode: "edge", mirror: false }]
            : [{ z: middle, mode: behind, mirror: false }];
    placed.set(
      part.id,
      starts.map(({ z, mode, mirror }) => glue(moved(mirror ? mirroredZ(local) : local, add3(at, v3(0, 0, z))), parent, side, mode)),
    );
  }

  const order = [...build.made.map((m) => m.part.id), ...build.bought.map((b) => b.part.id)];
  const shaped = (b: Built, faces: SolidFace[]) => (b.tier === undefined && b.spec.shape === "cutout" ? drawnCard(b.part, faces) : faces);
  return order.flatMap((id): Solid[] => {
    const { part, tier } = byId.get(id)!;
    return (placed.get(part.id) ?? []).map((glued, k) => {
      const faces = shaped(byId.get(id)!, glued);
      const { art } = part.attrs;
      if (tier !== undefined) return { partId: part.id, label: `${part.label} (${tier})`, tint: STAND_IN_TINT, faces, standIn: true };
      return {
        partId: part.id,
        label: part.label,
        tint: tint(part.category),
        faces,
        ...(art.length > 0 && k === 0 && { art: { face: faces.findIndex((f) => f.front), strokes: art } }),
      };
    });
  });
}
