import type { Placement, Region } from "../../core/types";
import { assumed, seen } from "../../core/vision";
import { contains, type Box, type Vec2 } from "./geometry";
import { kinds, sides } from "./taxonomy";
import type { PartTool, Side, View } from "./types";

/** What placement reads of a part: its crayon and where it was drawn, in canvas px. */
export interface Drawn {
  id: string;
  category: PartTool;
  box: Box;
  hull: Vec2[];
  region: Region;
}

const ROOT_SURE = 0.9;
const INSIDE_SURE = 0.8;
const NEAREST_SURE = 0.7;
const SIDE_SURE = 0.8;
const BEHIND_OVERLAP = 0.15;
const TWIN_SIZE = 1.7;
const TWIN_OFF_CENTRE = 0.2;
const TWIN_LEVEL = 0.35;

const areaOf = (b: Box) => b.w * b.h;
const centre = (b: Box): Vec2 => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

function gap(a: Box, b: Box): number {
  const dx = Math.max(0, b.x - (a.x + a.w), a.x - (b.x + b.w));
  const dy = Math.max(0, b.y - (a.y + a.h), a.y - (b.y + b.h));
  return Math.hypot(dx, dy);
}

function shared(a: Box, b: Box): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

const largest = (parts: readonly Drawn[]) =>
  parts.reduce<Drawn | undefined>((a, b) => (a && areaOf(a.box) >= areaOf(b.box) ? a : b), undefined);

export function rootOf(parts: readonly Drawn[]): Drawn | undefined {
  return largest(parts.filter((p) => p.category === "body")) ?? largest(parts);
}

/** The order parents come in: the root, then bodies, then heads, then everything else, bigger before smaller. */
function rankOf(root: Drawn) {
  const tier = (p: Drawn) => (p === root ? 0 : p.category === "body" ? 1 : p.category === "head" ? 2 : 3);
  return (a: Drawn, b: Drawn) => tier(a) - tier(b) || areaOf(b.box) - areaOf(a.box) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

/**
 * The part this one glues to, chosen from the parts ranked before it so the parts form one tree: the
 * smallest drawn around it, else the nearest of the crayons it usually sits on, else the root.
 */
function parentOf(part: Drawn, root: Drawn, before: readonly Drawn[]): Placement["parent"] {
  if (part === root) return seen(null, ROOT_SURE);
  const host = before.filter((p) => contains(p.box, part.box)).sort((a, b) => areaOf(a.box) - areaOf(b.box))[0];
  if (host) return seen(host.id, INSIDE_SURE);
  for (const category of kinds[part.category].sitsOn) {
    const nearest = before
      .filter((p) => p.category === category)
      .sort((a, b) => gap(part.box, a.box) - gap(part.box, b.box) || areaOf(b.box) - areaOf(a.box))[0];
    if (nearest) return seen(nearest.id, NEAREST_SURE);
  }
  return assumed(root.id);
}

/** Which side of its parent a part was drawn on, in the picture: above is top, and a part drawn inside its parent sits on its front. */
function sideOf(part: Drawn, parent: Drawn, inside: boolean): Side {
  const fallback = kinds[part.category].side;
  if (inside) return fallback === "back" ? "back" : "front";
  if ((fallback === "front" || fallback === "back") && shared(part.box, parent.box) >= BEHIND_OVERLAP * areaOf(part.box)) return fallback;
  const [a, b] = [centre(part.box), centre(parent.box)];
  const dx = (a.x - b.x) / (part.box.w / 2 + parent.box.w / 2 || 1);
  const dy = (a.y - b.y) / (part.box.h / 2 + parent.box.h / 2 || 1);
  if (Math.abs(dy) >= Math.abs(dx)) return dy < 0 ? "top" : "bottom";
  return dx < 0 ? "left" : "right";
}

const alike = (a: Box, b: Box) =>
  Math.max(a.w, b.w) <= TWIN_SIZE * Math.min(a.w, b.w) && Math.max(a.h, b.h) <= TWIN_SIZE * Math.min(a.h, b.h);

/**
 * How well two parts read as a drawn pair: in a front view, one each side of their parent's middle at
 * the same height; in a side view, a near and a far one drawn almost on top of each other. Lower is better.
 */
function pairing(a: Drawn, b: Drawn, parent: Drawn, view: View): number | null {
  if (!alike(a.box, b.box)) return null;
  const [ca, cb, cp] = [centre(a.box), centre(b.box), centre(parent.box)];
  const tall = Math.max(a.box.h, b.box.h);
  const wide = Math.max(a.box.w, b.box.w);
  if (view === "side") {
    const apart = Math.abs(ca.x - cb.x);
    return apart <= wide ? apart / wide : null;
  }
  const [oa, ob] = [ca.x - cp.x, cb.x - cp.x];
  if (oa * ob >= 0 || Math.abs(ca.y - cb.y) > TWIN_LEVEL * tall) return null;
  const off = Math.abs(oa + ob) / Math.max(parent.box.w, wide);
  return off <= TWIN_OFF_CENTRE ? off : null;
}

function twinsOf(parts: readonly Drawn[], parents: Map<string, string | null>, byId: Map<string, Drawn>, view: View): Map<string, string> {
  const candidates = parts.flatMap((a, i) =>
    parts.slice(i + 1).flatMap((b) => {
      const parent = parents.get(a.id);
      if (a.category !== b.category || !parent || parent !== parents.get(b.id)) return [];
      const score = pairing(a, b, byId.get(parent)!, view);
      return score === null ? [] : [{ a: a.id, b: b.id, score }];
    }),
  );
  const twins = new Map<string, string>();
  for (const { a, b } of candidates.sort((x, y) => x.score - y.score)) {
    if (twins.has(a) || twins.has(b)) continue;
    twins.set(a, b).set(b, a);
  }
  return twins;
}

/**
 * Reads how a drawing's parts fit together for the given view: each part's parent, the side of it the
 * part sits on, its layer, its drawn mirror twin, and how many copies it stands for. In a side view a
 * leg, arm, wing or horn drawn once stands for a near and a far copy.
 */
export function placeAll(parts: readonly Drawn[], view: View): Map<string, Placement> {
  const root = rootOf(parts);
  if (!root) return new Map();
  const byId = new Map(parts.map((p) => [p.id, p]));
  const ranked = [...parts].sort(rankOf(root));
  const parentClaims = new Map(ranked.map((p, i) => [p.id, parentOf(p, root, ranked.slice(0, i))]));
  const parents = new Map([...parentClaims].map(([id, c]) => [id, c.value]));
  const twins = twinsOf(parts, parents, byId, view);
  return new Map(
    parts.map((p): [string, Placement] => {
      const parent = parentClaims.get(p.id)!;
      const host = parent.value === null ? undefined : byId.get(parent.value);
      const side = host ? seen(sideOf(p, host, contains(host.box, p.box)), SIDE_SURE) : assumed<string>(kinds[p.category].side ?? sides[0]!);
      const twin = twins.get(p.id) ?? null;
      const doubled = view === "side" && twin === null && kinds[p.category].paired;
      return [
        p.id,
        {
          region: p.region,
          parent,
          side,
          layer: kinds[p.category].layer ?? 0,
          copies: assumed(doubled ? { n: 2, mirror: true } : { n: 1, mirror: false }),
          twin,
        },
      ];
    }),
  );
}
