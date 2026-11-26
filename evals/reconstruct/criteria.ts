import { SMALL_FACES, TOO_BIG } from "../../packs/papercraft/judge";
import type { PartTool } from "../../packs/papercraft";
import type { ChoiceFact, Expect, RunFacts, Side, SolidFact } from "./types";

export interface Verdict {
  pass: boolean;
  detail: string;
}

/** One thing a correct 3D reading must get right, checked against a run's facts. Add a criterion by adding an entry. */
export interface Criterion {
  id: string;
  label: string;
  check(run: RunFacts, expect: Expect): Verdict;
}

export const TOUCH_MM = 1;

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
const touching = (run: RunFacts, a: string, b: string) =>
  run.contacts.some((c) => ((c.a === a && c.b === b) || (c.a === b && c.b === a)) && c.mm <= TOUCH_MM);
const unplanned = (run: RunFacts): Verdict | null =>
  run.stage === "planned" ? null : { pass: false, detail: `no model: ${run.stage} (${run.reasons.join("; ")})` };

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
      const bodies = run.solids.filter((s) => s.category === "body").map((s) => s.partId);
      if (bodies.length === 0) return unplanned(run) ?? { pass: false, detail: "no body solid" };
      const reached = new Set(bodies);
      const glued = run.contacts.filter((c) => c.mm <= TOUCH_MM);
      for (let size = 0; size !== reached.size; ) {
        size = reached.size;
        for (const c of glued) if (reached.has(c.a) || reached.has(c.b)) reached.add(c.a).add(c.b);
      }
      const loose = run.solids
        .filter((s) => !reached.has(s.partId))
        .map((s) => {
          const nearest = Math.min(...run.contacts.filter((c) => c.a === s.partId || c.b === s.partId).map((c) => c.mm));
          return `${s.partId} loose (nearest solid ${nearest} mm)`;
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
        const placed = of(run, part).filter((p) => hosts.some((h) => touching(run, p.partId, h.partId) && SIDES[side](p, h))).length;
        return placed >= count ? [] : [`${part} on ${to} ${side} ${placed}/${count}`];
      });
      return unplanned(run) ?? ok(off);
    },
  },
];
