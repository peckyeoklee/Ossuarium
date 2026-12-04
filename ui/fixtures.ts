// Manuals for the UI preview and tests, built at module load by running the real engine (createSession, then
// Confirm, Model, Enumerate, Decide, Assemble, Instruct) on the samples of the preview pack in ./preview-pack.ts.
// DEMO DATA ONLY: every price is seeded from "UI preview fixture" at example.com and is not a real shop price.
import { createSession } from "../core/engine";
import type { Manual, Plan, Settings } from "../core/types";
import { PREVIEW_PRICES, PREVIEW_SAMPLES, previewPack } from "./preview-pack";

/** The decorations' heights in mm and the skill each fixture plans for (2: cut and fold card; 3 for the hat's rolled cone). */
const SETTINGS: Record<string, Settings> = {
  bat: { skill: 2, heightMm: 250 },
  pumpkin: { skill: 2, heightMm: 200 },
  ghost: { skill: 2, heightMm: 300 },
  "witch-hat": { skill: 3, heightMm: 300 },
};

/** Runs the engine on one preview sample. Parts the reader was unsure of are confirmed, as a user would. */
export function previewPlan(sampleId: string): Plan {
  const sample = PREVIEW_SAMPLES.find((s) => s.id === sampleId);
  if (!sample) throw new Error(`no preview sample "${sampleId}"`);
  const session = createSession({ pack: previewPack, settings: SETTINGS[sampleId]!, price: (key) => PREVIEW_PRICES[key] ?? null });
  session.setParts(sample.reading);
  for (const p of sample.reading) if (p.needsConfirm) session.confirmPart(p.id);
  return session.plan();
}

// The engine titles a manual with its root part's label ("Body"); the fixtures use the sample's name instead.
const manualFor = (sampleId: string): Manual => ({ ...previewPlan(sampleId).manual, title: PREVIEW_SAMPLES.find((s) => s.id === sampleId)!.name });

/** Cardboard bat: sphere body and head, cone ears on top, button eyes and fangs on the front, mirrored felt wings on the sides. */
export const batManual: Manual = manualFor("bat");
/** Paper jack-o'-lantern: round body, a cylinder stem on top, cut-out face pieces on the front. */
export const pumpkinManual: Manual = manualFor("pumpkin");
/** Felt ghost: a cut-out sheet body with a wavy hem, a round head, mirrored arms (missing: they need sewing). */
export const ghostManual: Manual = manualFor("ghost");
/** Witch hat: a cone crown on a thin cylinder brim, a ribbon band and a buckle. */
export const witchHatManual: Manual = manualFor("witch-hat");

/** The bat manual as if modelling had failed: every scene is empty, the text and prices stay. */
export const batManualNoModel: Manual = {
  ...batManual,
  steps: batManual.steps.map((s) => ({ ...s, scene: { ...s.scene, solids: [] } })),
};

/** Every fixture manual, for the preview's switcher and the tests. */
export const PREVIEW_MANUALS: { id: string; label: string; manual: Manual }[] = [
  { id: "bat", label: "Bat", manual: batManual },
  { id: "pumpkin", label: "Jack-o'-lantern", manual: pumpkinManual },
  { id: "ghost", label: "Ghost", manual: ghostManual },
  { id: "witch-hat", label: "Witch hat", manual: witchHatManual },
];
