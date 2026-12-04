// Public API: everything an app or demo needs.
import { createSession } from "./engine";
import type { Pack } from "./pack";
import type { Part, Plan, Price, Settings } from "./types";
import type { Reader } from "./vision";

export * from "./types";
export { definePack, defaultJudge, defaultLinks, defaultObjective, measure, packsFor, PackError } from "./pack";
export type { Pack, PackInput, OptionCtx, Sample, Judge, InstructCtx, InstructText } from "./pack";
export { read, confirmAllReader, replayReader, ReadError, READ_TIMEOUT_MS } from "./vision";
export type { Reader, Reading } from "./vision";
export { buildModel, checkTree, shapeOf, TreeError } from "./model";
export { ANCHORS, PRIMITIVES, primitiveArea, primitiveVolume, primitiveMesh, placeAt, validOutline, type AnchorFace } from "./shapes";
export { confirm, model, enumerate, decideParts, verdict, assemble, decide, instruct, EMPTY_VERDICT } from "./steps";
export { plural, inText } from "./instruct";
export type { InstructInput } from "./instruct";
export { createSession } from "./engine";
export type { Session, SessionOptions } from "./engine";

/** Read, Confirm, Model, Enumerate, Decide, Assemble, Instruct, Verdict in one call; the plan carries the manual. Parts below 0.6 stay out of totals unless listed in `confirmed`. */
export async function runPipeline(args: {
  pack: Pack;
  picture: unknown;
  settings: Settings;
  price?: (key: string) => Price | null;
  reader?: Reader;
  confirmed?: string[];
}): Promise<{ plan: Plan; parts: Part[] }> {
  const session = createSession({ pack: args.pack, settings: args.settings, ...(args.price ? { price: args.price } : {}), ...(args.reader ? { reader: args.reader } : {}) });
  await session.read(args.picture);
  for (const id of args.confirmed ?? []) session.confirmPart(id);
  return { plan: session.plan(), parts: session.parts() };
}
export { aiReader, buildPrompt, parseParts } from "./readers/ai";
