import type { Part } from "../../core/types";
import { assumed } from "../../core/vision";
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
import { fromHash, reduce, unsure, viewUnsure, type State } from "../../apps/papercraft/src/flow";
import { pickLesson, solve } from "../../apps/papercraft/src/solve";
import { extent, gapMm } from "./solids";
import type { Asked, ChoiceFact, Contact, PartFact, RunFacts, SolidFact, Stage, View } from "./types";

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
  const seen = new Map<string, number>();
  return solids.map((s) => {
    const { part, option } = plan.chosen.find((c) => c.part.id === s.partId)!;
    const faces = s.faces.map((f) => f.poly);
    const n = (seen.get(s.partId) ?? 0) + 1;
    seen.set(s.partId, n);
    return {
      id: n === 1 ? s.partId : `${s.partId}#${n}`,
      partId: s.partId,
      category: part.category as PartTool,
      label: s.label,
      option: option.id,
      shape: option.payload!.spec.shape,
      ...extent(faces),
      artStrokes: s.art?.strokes.length ?? 0,
      artFace: s.art && s.art.face >= 0 ? s.art.face : null,
      faces,
    };
  });
}

const contactsOf = (solids: readonly SolidFact[]): Contact[] =>
  solids.flatMap((a, i) => solids.slice(i + 1).map((b) => ({ a: a.id, b: b.id, mm: gapMm(a.faces, b.faces) })));

export interface Run {
  facts: RunFacts;
  /** What the Plan screen hands MeshView. */
  solids: Solid[];
}

async function read(drawing: Drawing, heightCm: PaperSettings["heightCm"]): Promise<State> {
  let state: State = fromHash("#/draw");
  for (const stroke of drawing.strokes) state = reduce(state, { type: "stroke", stroke });
  state = reduce(state, { type: "settings", patch: { heightCm } });
  return reduce(state, { type: "read", dissection: await strokeAdapter.dissect(state.flow.drawing) });
}

/** The questions the Check screen shows: which way the monster faces, and each part it is unsure of. */
function questionsOf({ flow }: State): string[] {
  if (flow.step === "draw") return [];
  const { value, confidence } = flow.frame.view;
  return [
    ...(viewUnsure(flow.frame) ? [`Which way is your monster facing? (assumed ${value}, confidence ${confidence})`] : []),
    ...unsure(flow.parts).map((p) => `What is ${p.label}? (read as ${p.category}, ${p.attrs.hint}, confidence ${p.confidence})`),
  ];
}

/**
 * Walks a drawing through the app as a teacher would: draw every stroke, read the parts, tap
 * "Yes, that's right" on each unsure one, answer which way the monster faces with `view` (or leave
 * it as the adapter assumed it when `view` is null), open the plan at the given height, and keep the
 * plan the lesson slider picks. Defaults (age band, sheets, lesson length) are the app's own.
 */
export async function runDrawing(drawing: Drawing, heightCm: PaperSettings["heightCm"], view: View | null): Promise<Run> {
  let state = await read(drawing, heightCm);
  const parts = state.flow.step === "draw" ? [] : state.flow.parts;
  for (const p of parts.filter((p) => p.needsConfirmation)) state = reduce(state, { type: "fix", id: p.id, fix: {} });
  if (view) state = reduce(state, { type: "view", view });
  const asked = questionsOf(state);
  state = reduce(state, { type: "go", step: "plan" });

  const { settings, lesson } = state.setup;
  const frame = state.flow.step === "draw" ? { view: assumed("front", 0) } : state.flow.frame;
  const base = { settings, lesson, view: frame.view, parts: parts.map(partFact), verdict: null, chosen: [], joints: [], lost: [], solids: [], contacts: [] };
  const stop = (stage: Stage, reasons: string[]): Run => ({ facts: rounded({ ...base, stage, reasons }), solids: [] });
  if (state.flow.step !== "plan") return asked.length > 0 ? stop("asks", asked) : stop("no-body", ["the Check screen keeps the plan button off"]);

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
      view: picked.plan.frame.view,
      verdict: picked.verdict,
      chosen: choices(picked.plan),
      joints: picked.plan.joints,
      lost: picked.plan.lost,
      solids: facts,
      contacts: contactsOf(facts),
    }),
    solids,
  };
}

/** The walk with nobody answering which way the monster faces: what the Check screen asks first, and how far it gets. */
export async function askedOf(drawing: Drawing): Promise<Asked> {
  const state = await read(drawing, 10);
  const run = await runDrawing(drawing, 10, null);
  return rounded({ view: run.facts.view, questions: questionsOf(state), stage: run.facts.stage });
}
