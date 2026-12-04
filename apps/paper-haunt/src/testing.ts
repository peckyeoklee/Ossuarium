// Test helper: plans a seeded sample (or a fixture drawing) through the real engine and builds its paper side.
import { createSession, type Plan, type Settings, type Skill } from "../../../core/index";
import pack, { buildPaper, drawings, fixtureDrawings, prices, readDrawing, toCoreParts, toParts, type PaperBuild } from "../../../packs/papercraft";

export const allDrawings = [...drawings, ...fixtureDrawings];

export function planSample(id: string, over: Partial<Settings> = {}): { plan: Plan; build: PaperBuild } {
  const d = allDrawings.find((x) => x.id === id)!;
  const settings: Settings = { skill: d.skill, heightMm: d.heightMm, ...over };
  const dis = readDrawing(d.drawing);
  const reading = toCoreParts(dis.parts);
  const s = createSession({ pack, settings, price: (k) => prices[k] ?? null });
  s.setParts(reading);
  reading.forEach((p) => s.confirmPart(p.id));
  const plan = s.plan();
  return { plan, build: buildPaper(dis.frame, toParts(dis.parts), plan, settings.skill as Skill, settings.heightMm) };
}
