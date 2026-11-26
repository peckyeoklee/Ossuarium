import { SMALL_FACES, TOO_BIG } from "../../packs/papercraft/judge";
import type { PartTool } from "../../packs/papercraft";
import type { Drawn, DrawnPart } from "./drawn";
import { areaOf, axisGapDeg, corners, gridAround, hull, insideConvex, iou, moments, normalised, outlineGap, overlap, paint, type Pt } from "./plane";
import { centreOf, faceNormal, mirroredGapMm, paperCentre, penetrationMm, within } from "./solids";
import type { ChoiceFact, Expect, RunFacts, Side, SolidFact } from "./types";

export interface Verdict {
  pass: boolean;
  detail: string;
}

/**
 * One thing a correct 3D reading must get right, checked against a run's facts, the case's expect, and
 * the parts the eval itself finds in the drawing. Add a criterion by adding an entry.
 */
export interface Criterion {
  id: string;
  label: string;
  check(run: RunFacts, expect: Expect, drawn: Drawn): Verdict;
}

export const TOUCH_MM = 1;
/** Requirement 9.8's limits. */
export const JOIN_MM = 2;
export const BURIED_MM = 2;
export const TWIN_MM = 1;
export const AXIS_DEG = 15;
export const SILHOUETTE_IOU = 0.8;
export const HEIGHT_SHARE = 0.05;
export const OUTLINE_IOU = 0.85;
/** A drawn part this many times longer than wide has a long axis the model must follow. */
export const ELONGATED = 2;
/** A built part needs at least this aspect for its long axis to point anywhere. */
export const HAS_AXIS = 1.5;
/** Corners within this height of the lowest point stand on the table: a paper model settles onto a foot this little short. */
export const GROUND_MM = 2;
/** A model standing on one patch needs it this deep, front to back, not to tip over. */
export const ONE_FOOT_DEPTH_MM = 15;
/** A face whose outward normal points this much towards the viewer is a front face. */
export const FACING = 0.7;
/** A solid thinner than this, front to back, is a flat card. */
export const FLAT_MM = 0.1;

/** Why a teacher would accept a part being left off: the plan shows every other option was impossible or would not fit. */
const ACCEPTED_SKIP: ((why: string) => boolean)[] = [
  (why) => why.endsWith(`: ${SMALL_FACES}`),
  (why) => why.endsWith(`: ${TOO_BIG}`),
  (why) => /: total would be \d+ min > \d+ min$/.test(why),
  (why) => /: needs skill \d$/.test(why),
];
const accepted = (skip: ChoiceFact) => skip.why.every((why) => ACCEPTED_SKIP.some((accept) => accept(why)));

/** Where a part sits against the solid it touches, in model axes: x right, y up, z towards the viewer. */
const SIDES: Record<Side, (part: SolidFact, host: SolidFact) => boolean> = {
  left: (p, h) => p.centre.x < h.min.x,
  right: (p, h) => p.centre.x > h.max.x,
  top: (p, h) => p.centre.y > h.max.y,
  bottom: (p, h) => p.centre.y < h.min.y,
  front: (p, h) => p.centre.z > h.centre.z && p.centre.x > h.min.x && p.centre.x < h.max.x && p.centre.y > h.min.y && p.centre.y < h.max.y,
  back: (p, h) => p.centre.z < h.centre.z,
};

const ok = (fails: string[], none = "ok"): Verdict => ({ pass: fails.length === 0, detail: fails.length === 0 ? none : fails.join("; ") });
const of = (run: RunFacts, category: PartTool) => run.solids.filter((s) => s.category === category);
const gapOf = (run: RunFacts, a: string, b: string) => run.contacts.find((c) => (c.a === a && c.b === b) || (c.a === b && c.b === a))?.mm ?? Infinity;
const touching = (run: RunFacts, a: string, b: string) => gapOf(run, a, b) <= TOUCH_MM;
const unplanned = (run: RunFacts): Verdict | null =>
  run.stage === "planned" ? null : { pass: false, detail: `no model: ${run.stage} (${run.reasons.join("; ")})` };
const mm = (n: number) => `${n < 10 ? n.toFixed(2) : n.toFixed(1)} mm`;
const fixed = (n: number, digits = 2) => n.toFixed(digits);
const deg = (radians: number) => `${Math.round((radians * 180) / Math.PI)}°`;

/** A solid as the child would see it from where they drew it: its faces flattened onto x and y, with y turned to point down like the paper's. */
const flattened = (s: SolidFact): Pt[][] => s.faces.map((f) => f.map((p) => ({ x: p.x, y: -p.y })));
const outlineOf = (s: SolidFact) => hull(flattened(s).flat());
const isFlat = (s: SolidFact) => s.max.z - s.min.z < FLAT_MM;
const shapeOf = (polys: Pt[][]) => {
  const grid = gridAround(polys.flat(), 160);
  return moments(grid, paint(grid, polys));
};

/** The drawn part a solid was built from: the same category's part whose box overlaps the box the adapter read most, else the nearest. */
function drawnFor(s: SolidFact, run: RunFacts, drawn: Drawn): DrawnPart | null {
  const box = run.parts.find((p) => p.id === s.partId)?.box;
  const same = drawn.parts.filter((d) => d.category === s.category);
  if (!box || same.length === 0) return null;
  const shared = (d: DrawnPart) =>
    Math.max(0, Math.min(box.x + box.w, d.box.x + d.box.w) - Math.max(box.x, d.box.x)) *
    Math.max(0, Math.min(box.y + box.h, d.box.y + d.box.h) - Math.max(box.y, d.box.y));
  const away = (d: DrawnPart) => Math.hypot(box.x + box.w / 2 - d.fill.centre.x, box.y + box.h / 2 - d.fill.centre.y);
  return [...same].sort((a, b) => shared(b) - shared(a) || away(a) - away(b))[0]!;
}

/** Twin solids in pairs: outermost left with outermost right in a front view; side by side, near with far, in a side view. */
function twinPairs(run: RunFacts, expect: Expect, category: PartTool, pairs: number): [SolidFact, SolidFact][] | string {
  const list = of(run, category).sort((a, b) => a.centre.x - b.centre.x);
  if (list.length < 2 * pairs) return `${category}: ${list.length} solids for ${pairs} mirrored pairs`;
  return Array.from({ length: pairs }, (_, i): [SolidFact, SolidFact] =>
    expect.view === "front" ? [list[i]!, list[list.length - 1 - i]!] : [list[2 * i]!, list[2 * i + 1]!],
  );
}

/** How much of the drawing the model covers, seen from where the child drew it, at one scale and centred on each other. */
export function silhouetteIoU(run: RunFacts, drawn: Drawn): number {
  const faces = run.solids.flatMap(flattened);
  const ys = faces.flat().map((p) => p.y);
  const k = drawn.height / Math.max(Math.max(...ys) - Math.min(...ys), 1e-6);
  const scaled = faces.map((f) => f.map((p) => ({ x: p.x * k, y: p.y * k })));
  const model = shapeOf(scaled).centre;
  const paper = gridAround(drawn.polygons.flat(), 200);
  const want = moments(paper, paint(paper, drawn.polygons, drawn.lines)).centre;
  const moved = scaled.map((f) => f.map((p) => ({ x: p.x - model.x + want.x, y: p.y - model.y + want.y })));
  const grid = gridAround([...moved.flat(), ...drawn.polygons.flat()], 240);
  return iou(paint(grid, moved), paint(grid, drawn.polygons, drawn.lines));
}

/**
 * The patches a model stands on, as outlines on the table (x across, z front to back, held in y), and
 * whether its paper's centre of mass falls inside them. Feet within a glue gap of each other are one patch.
 */
export function footing(run: RunFacts): { patches: Pt[][]; deepest: number; inside: boolean } {
  const ground = Math.min(...run.solids.map((s) => s.min.y));
  const feet = run.solids.flatMap((s) => {
    const down = s.faces.flat().filter((p) => p.y <= ground + GROUND_MM);
    return down.length > 0 ? [hull(down.map((p) => ({ x: p.x, y: p.z })))] : [];
  });
  const patches: Pt[][] = [];
  for (const foot of feet) {
    const joined = patches.filter((p) => outlineGap(p, foot) <= TOUCH_MM);
    patches.splice(0, patches.length, ...patches.filter((p) => !joined.includes(p)), hull([foot, ...joined].flat()));
  }
  const depthOf = (p: Pt[]) => Math.max(...p.map((q) => q.y)) - Math.min(...p.map((q) => q.y));
  const base = hull(patches.flat());
  const com = paperCentre(run.solids.map((s) => s.faces));
  return { patches, deepest: Math.max(0, ...patches.map(depthOf)), inside: areaOf(base) > 1e-6 && insideConvex({ x: com.x, y: com.z }, base) };
}

export const criteria: Criterion[] = [
  {
    id: "solids",
    label: "solids per category",
    check(run, expect) {
      const categories = new Set([...Object.keys(expect.solids), ...run.solids.map((s) => s.category)]) as Set<PartTool>;
      const off = [...categories].flatMap((c) => {
        const want = expect.solids[c] ?? 0;
        const got = of(run, c).length;
        return got === want ? [] : [`${c} ${got}/${want}`];
      });
      return unplanned(run) ?? ok(off);
    },
  },
  {
    id: "dropped",
    label: "no silent drop",
    check(run, expect) {
      const lost = (Object.entries(expect.drawn) as [PartTool, number][]).flatMap(([c, drawn]) => {
        const read = run.parts.filter((p) => p.category === c).length;
        const built = of(run, c).length;
        const skips = run.chosen.filter((p) => p.category === c && p.tier === "skip");
        const excused = skips.filter(accepted);
        if (built + excused.length >= drawn) return [];
        const unexcused = skips.filter((p) => !accepted(p)).map((p) => `; ${p.partId} left off (${p.why.join(", ")})`);
        return [`${c}: drew ${drawn}, read ${read}, built ${built}, left off with a reason ${excused.length}${unexcused.join("")}`];
      });
      return unplanned(run) ?? ok(lost);
    },
  },
  {
    id: "connected",
    label: "connected to body",
    check(run) {
      const bodies = run.solids.filter((s) => s.category === "body").map((s) => s.id);
      if (bodies.length === 0) return unplanned(run) ?? { pass: false, detail: "no body solid" };
      const reached = new Set(bodies);
      const glued = run.contacts.filter((c) => c.mm <= TOUCH_MM);
      for (let size = 0; size !== reached.size; ) {
        size = reached.size;
        for (const c of glued) if (reached.has(c.a) || reached.has(c.b)) reached.add(c.a).add(c.b);
      }
      const loose = run.solids
        .filter((s) => !reached.has(s.id))
        .map((s) => {
          const nearest = Math.min(...run.contacts.filter((c) => c.a === s.id || c.b === s.id).map((c) => c.mm));
          return `${s.id} loose (nearest solid ${nearest} mm)`;
        });
      return ok(loose);
    },
  },
  {
    id: "order",
    label: "left/right order",
    check(run, expect) {
      const off = expect.leftToRight.flatMap((want) => {
        const got = run.solids
          .filter((s) => want.includes(s.category))
          .sort((a, b) => a.centre.x - b.centre.x)
          .map((s) => s.category);
        return got.join() === want.join() ? [] : [`want ${want.join(" ")}, got ${got.join(" ") || "nothing"}`];
      });
      return unplanned(run) ?? ok(off);
    },
  },
  {
    id: "attach",
    label: "attachments",
    check(run, expect) {
      const off = expect.attach.flatMap(({ part, to, side, count = 1 }) => {
        const hosts = of(run, to);
        const placed = of(run, part).filter((p) => hosts.some((h) => touching(run, p.id, h.id) && SIDES[side](p, h))).length;
        return placed >= count ? [] : [`${part} on ${to} ${side} ${placed}/${count}`];
      });
      return unplanned(run) ?? ok(off);
    },
  },
  {
    id: "forced",
    label: "no forced losses",
    check(run) {
      const forced = run.lost.filter((l) => l.forced);
      const why = (id: string) => run.chosen.find((c) => c.partId === id)?.why.join(", ") ?? "";
      const fails = [
        ...forced.map((l) => `${l.partId} forced off (${why(l.partId)})`),
        ...(forced.length > 0 && run.verdict?.ok ? ["the verdict still says ok"] : []),
      ];
      return unplanned(run) ?? ok(fails);
    },
  },
  {
    id: "joined",
    label: "joined to parent",
    check(run) {
      const roots = new Set(run.parts.filter((p) => p.parent === null).map((p) => p.id));
      const fails = run.solids.flatMap((s) => {
        if (roots.has(s.partId)) return [];
        const joint = run.joints.find((j) => j.childId === s.partId);
        if (!joint) return [`${s.id} has no parent in the plan`];
        const hosts = run.solids.filter((h) => h.partId === joint.parentId);
        if (hosts.length === 0) return [`${s.id}'s parent ${joint.parentId} is not built`];
        const gap = Math.min(...hosts.map((h) => gapOf(run, s.id, h.id)));
        return gap <= JOIN_MM ? [] : [`${s.id} is ${mm(gap)} from ${joint.parentId}`];
      });
      return unplanned(run) ?? ok(fails);
    },
  },
  {
    id: "buried",
    label: "not buried",
    check(run) {
      const fails = run.solids.flatMap((a, i) =>
        run.solids.slice(i + 1).flatMap((b) => {
          const centred = [
            ...(within(centreOf(a.faces), b.faces) ? [`${a.id}'s centre is inside ${b.id}`] : []),
            ...(within(centreOf(b.faces), a.faces) ? [`${b.id}'s centre is inside ${a.id}`] : []),
          ];
          const into = gapOf(run, a.id, b.id) > 0 ? 0 : penetrationMm(a.faces, b.faces);
          return [...centred, ...(into > BURIED_MM ? [`${a.id} and ${b.id} overlap by ${mm(into)}`] : [])];
        }),
      );
      return unplanned(run) ?? ok(fails);
    },
  },
  {
    id: "twins",
    label: "mirror twins equal",
    check(run, expect) {
      const across = expect.view === "front" ? "x" : "z";
      const fails = (expect.twins ?? []).flatMap(({ category, pairs }) => {
        const paired = twinPairs(run, expect, category, pairs);
        if (typeof paired === "string") return [paired];
        return paired.flatMap(([a, b]) => {
          if (a.option !== b.option) return [`${a.id} is ${a.option}, ${b.id} is ${b.option}`];
          const gap = mirroredGapMm(a.faces, b.faces, across);
          return gap <= TWIN_MM ? [] : [`${a.id} and ${b.id} differ by ${mm(gap)} mirrored across ${across}`];
        });
      });
      return unplanned(run) ?? ok(fails);
    },
  },
  {
    id: "axis",
    label: "long axes",
    check(run, _, drawn) {
      const fails = run.solids.flatMap((s) => {
        const d = drawnFor(s, run, drawn);
        if (!d || d.fill.aspect < ELONGATED) return [];
        const built = shapeOf(flattened(s));
        const want = `drawn ${fixed(d.fill.aspect, 1)}:1 at ${deg(d.fill.angle)}`;
        if (built.aspect < HAS_AXIS) return [`${s.id}: ${want}, built ${fixed(built.aspect, 1)}:1`];
        const off = axisGapDeg(built.angle, d.fill.angle);
        return off <= AXIS_DEG ? [] : [`${s.id}: ${want}, built at ${deg(built.angle)}`];
      });
      return unplanned(run) ?? ok(fails);
    },
  },
  {
    id: "silhouette",
    label: "silhouette",
    check(run, _, drawn) {
      if (run.stage !== "planned") return unplanned(run)!;
      const score = silhouetteIoU(run, drawn);
      return { pass: score >= SILHOUETTE_IOU, detail: `IoU ${fixed(score)}` };
    },
  },
  {
    id: "height",
    label: "height",
    check(run) {
      if (run.stage !== "planned") return unplanned(run)!;
      const tall = Math.max(...run.solids.map((s) => s.max.y)) - Math.min(...run.solids.map((s) => s.min.y));
      const want = run.settings.heightCm * 10;
      return { pass: Math.abs(tall - want) <= HEIGHT_SHARE * want, detail: `${mm(tall)} tall for ${want} mm` };
    },
  },
  {
    id: "stands",
    label: "stands",
    check(run) {
      if (run.stage !== "planned") return unplanned(run)!;
      const { patches, deepest, inside } = footing(run);
      const fails = [
        ...(patches.length < 2 && deepest < ONE_FOOT_DEPTH_MM ? [`stands on ${patches.length} patch ${mm(deepest)} deep`] : []),
        ...(inside ? [] : [`its centre of mass is outside the ${patches.length} patches it stands on`]),
      ];
      return ok(fails, `${patches.length} patches`);
    },
  },
  {
    id: "depth",
    label: "front/back depth",
    check(run, expect) {
      const body = of(run, "body")[0];
      if (!body) return unplanned(run) ?? { pass: false, detail: "no body solid" };
      const plane = body.centre.z;
      const placed = (expect.depth ?? []).flatMap(({ part, side }) =>
        of(run, part).flatMap((s) => {
          const right = side === "back" ? s.centre.z < plane : s.centre.z > plane;
          return right ? [] : [`${s.id} is not ${side === "back" ? "behind" : "in front of"} the body (z ${fixed(s.centre.z, 1)}, body ${fixed(plane, 1)})`];
        }),
      );
      const copies = expect.view === "side" ? (expect.twins ?? []) : [];
      const across = copies.flatMap(({ category, pairs }) => {
        const paired = twinPairs(run, expect, category, pairs);
        if (typeof paired === "string") return [paired];
        return paired.flatMap(([a, b]) => {
          const [za, zb] = [a.centre.z - plane, b.centre.z - plane];
          if (za * zb >= 0) return [`${a.id} and ${b.id} are not on either side of the body's middle`];
          return Math.abs(za + zb) <= TWIN_MM ? [] : [`${a.id} and ${b.id} sit ${mm(Math.abs(za))} and ${mm(Math.abs(zb))} off the body's middle`];
        });
      });
      return unplanned(run) ?? ok([...placed, ...across]);
    },
  },
  {
    id: "shapes",
    label: "plausible shapes",
    check(run, expect, drawn) {
      const fails = run.solids.flatMap((s) => {
        const as = expect.drawnAs?.[s.category];
        const n = corners(outlineOf(s));
        const wrong = [
          ...(as === "rect" && n < 4 ? [`${s.id}: drawn as a rectangle, built as a ${n}-cornered ${s.option}`] : []),
          ...(as === "oval" && n <= 4 ? [`${s.id}: drawn as an oval, built as a ${n}-cornered ${s.option}`] : []),
        ];
        const d = drawnFor(s, run, drawn);
        if (!isFlat(s) || !d) return wrong;
        const match = overlap(normalised(flattened(s)), normalised([d.hull]));
        return match >= OUTLINE_IOU ? wrong : [...wrong, `${s.id}: flat outline matches its drawn hull at IoU ${fixed(match)}`];
      });
      return unplanned(run) ?? ok(fails);
    },
  },
  {
    id: "art",
    label: "pen art placed",
    check(run, expect) {
      const want = new Map((expect.art ?? []).map((a) => [a.on, a.strokes]));
      const categories = new Set([...want.keys(), ...run.solids.filter((s) => s.artStrokes > 0).map((s) => s.category)]);
      const counts = [...categories].flatMap((c) => {
        const got = of(run, c).reduce((n, s) => n + s.artStrokes, 0);
        return got === (want.get(c) ?? 0) ? [] : [`${c} carries ${got} of ${want.get(c) ?? 0} pen strokes`];
      });
      const faces = run.solids.flatMap((s) => {
        if (s.artStrokes === 0) return [];
        const face = s.artFace === null ? undefined : s.faces[s.artFace];
        if (!face) return [`${s.id}'s art is on no face`];
        const towards = faceNormal(face).z;
        return towards >= FACING ? [] : [`${s.id}'s art face points away from the viewer (normal z ${fixed(towards)})`];
      });
      return unplanned(run) ?? ok([...counts, ...faces]);
    },
  },
];
