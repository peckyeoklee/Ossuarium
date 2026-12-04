// Test helper: plans a seeded sample through the real engine and builds its paper side.
import { createSession, type Plan, type Settings, type Skill } from "../../../core/index";
import pack, { buildPaper, drawings, readDrawing, toParts, type PaperBuild } from "../../../packs/papercraft";

export function planSample(id: string, over: Partial<Settings> = {}): { plan: Plan; build: PaperBuild } {
  const d = drawings.find((x) => x.id === id)!;
  const sample = pack.samples.find((s) => s.id === id)!;
  const settings: Settings = { skill: d.skill, heightMm: d.heightMm, ...over };
  const s = createSession({ pack, settings, price: (k) => sample.prices[k] ?? null });
  s.setParts(sample.reading);
  sample.reading.forEach((p) => s.confirmPart(p.id));
  const plan = s.plan();
  const dis = readDrawing(d.drawing);
  return { plan, build: buildPaper(dis.frame, toParts(dis.parts), plan, settings.skill as Skill, settings.heightMm) };
}
