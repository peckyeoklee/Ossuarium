import { createSession, type Judge, type Part, type Plan, type Price, type Skill } from "../../../core/index";
import pack, { prices, type Tier } from "../../../packs/costume";
import type { Reading } from "./reading";

/** The wearer's height: the model is scaled to it, so recipe quantities fit a person. */
export const HEIGHT_MM = 1700;

export interface Choices {
  skill: Skill;
  /** integer cents; undefined = no limit. */
  budget?: number;
  /** count cap on make-yourself picks; undefined = no limit. */
  maxMakes?: number;
  own: string[];
  /** "I'd rather make the hat": a tier per part, kept when that tier has a usable option. */
  want: Record<string, Exclude<Tier, "own">>;
  confirmed: string[];
}

export const WANT_WORD: Record<Exclude<Tier, "own">, string> = { buy: "buy it", modify: "change one", build: "make it" };

/** The pack's judge, then the wearer's wishes: keep only the wanted tier when it has a usable option. */
export function wantJudge(base: Judge, want: Choices["want"]): Judge {
  return (options, settings) => {
    const judged = base(options, settings);
    const tier = options[0] && want[options[0].partId];
    const match = tier ? judged.kept.filter((o) => o.tier === tier) : [];
    if (!tier || match.length === 0) return judged;
    const passed = judged.kept.filter((o) => o.tier !== tier).map((option) => ({ option, reason: `you asked to ${WANT_WORD[tier]}` }));
    return { kept: match, excluded: [...judged.excluded, ...passed] };
  };
}

/** Prices: a shop listing found for a part beats nothing; everything else is the pack's seeded catalogue. */
export const priceFrom =
  (listings: Record<string, Price>) =>
  (key: string): Price | null =>
    listings[key] ?? prices[key] ?? null;

/** Confirm, Model, Enumerate, Decide, Assemble and Verdict for one reading and one set of choices. */
export function solve(reading: Reading, choices: Choices, listings: Record<string, Price> = {}): { plan: Plan; parts: Part[] } {
  const session = createSession({
    pack: { ...pack, judge: wantJudge(pack.judge, choices.want) },
    settings: {
      skill: choices.skill,
      heightMm: HEIGHT_MM,
      own: choices.own,
      ...(choices.budget !== undefined ? { budget: choices.budget } : {}),
      ...(choices.maxMakes !== undefined ? { maxMakes: choices.maxMakes } : {}),
    },
    price: priceFrom(listings),
  });
  session.setParts(reading.parts);
  for (const id of choices.confirmed) session.confirmPart(id);
  return { plan: session.plan(), parts: session.parts() };
}
