import { useMemo } from "react";
import { createSession, type Plan, type Settings } from "../../../core/index";
import pack, { buildPaper, paperVerdict, prices, toCoreParts, type PaperBuild, type PaperVerdict } from "../../../packs/papercraft";
import type { Reading, Setup } from "./flow";

export interface Solution {
  settings: Settings;
  plan: Plan;
  build: PaperBuild;
  paper: PaperVerdict;
}

export const settingsOf = (setup: Setup): Settings => ({
  skill: setup.skill,
  heightMm: setup.heightMm,
  ...(setup.budget !== undefined ? { budget: setup.budget } : {}),
  ...(setup.maxMakes !== undefined ? { maxMakes: setup.maxMakes } : {}),
});

/**
 * Runs the engine on the checked parts: Confirm, Model, Enumerate, Decide, Assemble, Verdict. Prices are the pack's
 * seeded catalogue, injected here; the pack never fetches. Then builds nets for the parts the engine chose to make.
 */
export function solve({ frame, parts }: Reading, setup: Setup): Solution {
  const settings = settingsOf(setup);
  const session = createSession({ pack, settings, price: (key) => prices[key] ?? null });
  session.setParts(toCoreParts(parts));
  for (const p of parts) if (!p.needsConfirmation) session.confirmPart(p.id);
  const plan = session.plan();
  const build = buildPaper(frame, parts, plan, setup.skill, setup.heightMm);
  return { settings, plan, build, paper: paperVerdict(build) };
}

export function useSolution(read: Reading, setup: Setup): Solution {
  const { frame, parts } = read;
  return useMemo(() => solve({ frame, parts }, setup), [frame, parts, setup]);
}
