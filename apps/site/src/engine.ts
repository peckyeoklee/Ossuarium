// The real engine, run in the browser on packs/example. Nothing here is mocked.
import { buildModel, createSession, replayReader, type Part, type Plan, type Session, type Shapes, type Skill, type Solid } from "skeleton-key";
import example from "../../../packs/example";

export const pack = example;
export const HEIGHT_MM = 300;
export const DEFAULT_SKILL: Skill = 3;

export const sampleById = (id: string) => {
  const s = pack.samples.find((x) => x.id === id);
  if (!s) throw new Error(`no sample "${id}" in packs/example`);
  return s;
};

/** A session that reads the sample's picture with the replay reader (the recorded reading, no model call). */
export function sessionFor(sampleId: string, skill: Skill): Session {
  const sample = sampleById(sampleId);
  return createSession({
    pack,
    settings: { skill, heightMm: HEIGHT_MM },
    price: (key) => sample.prices[key] ?? null,
    reader: replayReader(sample.reading),
  });
}

/** The plan with every part confirmed, used for the hero drawing. */
export function confirmedPlan(sampleId: string, skill: Skill = DEFAULT_SKILL): Plan {
  const sample = sampleById(sampleId);
  const s = sessionFor(sampleId, skill);
  s.setParts(sample.reading);
  sample.reading.forEach((p) => s.confirmPart(p.id));
  return s.plan();
}

const part = (id: string, category: string, parent: string | null): Part => ({ id, category, label: id, confidence: 1, parent, copies: 1, needsConfirm: false });

/** Line-art for the app cards, built by core's Model step from a few parts and shape priors (not from the apps' packs). */
export function cardArt(kind: "hat" | "pumpkin"): Solid[] {
  if (kind === "hat") {
    const shapes: Shapes = {
      brim: { w: 12, h: 0.6, d: 12, kind: "cylinder" },
      band: { w: 6.4, h: 1.4, d: 6.4, kind: "cylinder" },
      crown: { w: 6.4, h: 9, d: 6.4, kind: "cone" },
    };
    return buildModel([part("brim", "brim", null), part("band", "band", "brim"), part("crown", "crown", "band")], shapes, { heightMm: HEIGHT_MM }).solids;
  }
  const shapes: Shapes = {
    body: { w: 10, h: 8, d: 10, kind: "sphere" },
    stem: { w: 1.2, h: 2.2, d: 1.2, kind: "cylinder" },
  };
  return buildModel([part("body", "body", null), part("stem", "stem", "body")], shapes, { heightMm: HEIGHT_MM }).solids;
}
