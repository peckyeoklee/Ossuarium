// Run a pack's sample end to end and get the manual. Type-checked with the repo (`npm run typecheck`).
import { createSession, replayReader, type Pack, type Plan } from "skeleton-key";

export async function manualFor(pack: Pack, sampleId: string): Promise<Plan> {
  const sample = pack.samples.find((s) => s.id === sampleId);
  if (!sample) throw new Error(`no sample ${sampleId}`);

  const session = createSession({
    pack,
    settings: { skill: 3, heightMm: 300 },
    price: (key) => sample.prices[key] ?? null, // injected; a pack never fetches
    reader: replayReader(sample.reading), // or your own vision reader
  });

  await session.read(sample.picture); // Read
  for (const part of session.parts()) {
    if (part.needsConfirm) session.confirmPart(part.id); // Confirm (ask the user first)
  }
  return session.plan(); // Model → Enumerate → Decide → Assemble → Instruct → Verdict
}

// const { manual, verdict } = await manualFor(pack, "birdhouse-full");
// manual.inTheBox is one line per part (own, buy, make or missing) with cents
// manual.steps are numbered steps, each with scene.solids to draw
