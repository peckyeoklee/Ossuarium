import type { Part } from "../../core/types";
import {
  previewSolids,
  strokeAdapter,
  type Drawing,
  type PaperAttrs,
  type PaperPlan,
  type PaperSettings,
  type PartTool,
  type Solid,
} from "../../packs/papercraft";
import { fromHash, reduce, type State } from "../../apps/papercraft/src/flow";
import { pickLesson, solve } from "../../apps/papercraft/src/solve";
import { extent, gapMm } from "./solids";
import type { ChoiceFact, Contact, PartFact, RunFacts, SolidFact, Stage, View } from "./types";

const round = (n: number) => Math.round(n * 1000) / 1000 + 0;
const rounded = <T>(value: T): T => JSON.parse(JSON.stringify(value, (_, v) => (typeof v === "number" ? round(v) : v)));

const partFact = (p: Part<PaperAttrs>): PartFact => ({
  id: p.id,
  category: p.category as PartTool,
  label: p.label,
  confidence: p.confidence,
  unsure: p.needsConfirmation,
  parent: p.place.parent.value,
  side: p.place.side.value,
  hint: p.attrs.hint,
  box: p.attrs.box,
  artStrokes: p.attrs.art.length,
});

function choices(plan: PaperPlan): ChoiceFact[] {
  return plan.chosen.map(({ part, option, explain }) => ({
    partId: part.id,
    category: part.category as PartTool,
    label: part.label,
    tier: option.tier,
    option: option.label,
    shape: option.payload?.spec.shape ?? null,
    minutes: option.minutes,
    why: [...explain.slice(1), ...plan.excluded.filter((e) => e.partId === part.id).map((e) => `${e.label}: ${e.reason}`)],
  }));
}

function solidFacts(plan: PaperPlan, solids: readonly Solid[]): SolidFact[] {
  return solids.map((s) => {
    const { part, option } = plan.chosen.find((c) => c.part.id === s.partId)!;
    const faces = s.faces.map((f) => f.poly);
    return {
      partId: s.partId,
      category: part.category as PartTool,
      label: s.label,
      shape: option.payload!.spec.shape,
      ...extent(faces),
      artStrokes: s.art?.strokes.length ?? 0,
      faces,
    };
  });
}

const contactsOf = (solids: readonly SolidFact[]): Contact[] =>
  solids.flatMap((a, i) => solids.slice(i + 1).map((b) => ({ a: a.partId, b: b.partId, mm: gapMm(a.faces, b.faces) })));

/**
 * Walks a drawing through the app as a teacher would: draw every stroke, read the parts, tap
 * "Yes, that's right" on each unsure one, answer which way the monster faces with the view it was
 * drawn in, open the plan at the given height, and keep the plan the lesson slider picks. Defaults
 * (age band, sheets, lesson length) are the app's own.
 */
export interface Run {
  facts: RunFacts;
  /** What the Plan screen hands MeshView. */
  solids: Solid[];
}

export async function runDrawing(drawing: Drawing, heightCm: PaperSettings["heightCm"], view: View): Promise<Run> {
  let state: State = fromHash("#/draw");
  for (const stroke of drawing.strokes) state = reduce(state, { type: "stroke", stroke });
  state = reduce(state, { type: "settings", patch: { heightCm } });
  state = reduce(state, { type: "read", dissection: await strokeAdapter.dissect(state.flow.drawing) });
  const read = state.flow.step === "draw" ? [] : state.flow.parts;
  for (const p of read.filter((p) => p.needsConfirmation)) state = reduce(state, { type: "fix", id: p.id, fix: {} });
  state = reduce(state, { type: "view", view });
  state = reduce(state, { type: "go", step: "plan" });

  const { settings, lesson } = state.setup;
  const base = { settings, lesson, parts: read.map(partFact), verdict: null, chosen: [], solids: [], contacts: [] };
  const stop = (stage: Stage, reasons: string[]): Run => ({ facts: rounded({ ...base, stage, reasons }), solids: [] });
  if (state.flow.step !== "plan") return stop("no-body", ["the Check screen keeps the plan button off"]);

  const outcome = await solve(state.flow, settings, state.flow.sample !== null);
  if (outcome.kind === "needsConfirmation") return stop("no-body", [`check ${outcome.partIds.join(", ")} first`]);
  if (outcome.kind === "infeasible") return stop("infeasible", outcome.result.reasons);
  const picked = pickLesson(outcome, settings, lesson);
  if (picked.kind === "infeasible") return stop("over-lesson", picked.result.reasons);

  const solids = previewSolids(picked.plan);
  const facts = solidFacts(picked.plan, solids);
  return {
    facts: rounded({
      ...base,
      stage: "planned",
      reasons: [],
      verdict: picked.verdict,
      chosen: choices(picked.plan),
      solids: facts,
      contacts: contactsOf(facts),
    }),
    solids,
  };
}
