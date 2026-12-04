import type { Skill } from "../../../../core/index";
import type { Tier } from "../../../../packs/costume";
import { dollars, type Action, type ChatState } from "./script";

/**
 * Turns a typed message into the same actions the buttons send. It runs in the browser, free and offline; anything
 * it cannot map comes back empty, and the Necromancer says what it can do. No dates or hours: there is no time here.
 */

export type Command = "shop" | "cheaper";

export interface Heard {
  actions: Action[];
  command?: Command;
}

const STOP = new Set(["the", "a", "an", "my", "and", "of", "with", "for", "to", "it", "one", "some", "i", "have", "own", "got", "rather", "make", "buy", "change", "remove"]);
const words = (s: string) => s.toLowerCase().match(/[a-z]+/g)?.filter((w) => !STOP.has(w)) ?? [];
const stem = (w: string) => w.replace(/(es|s)$/, "");
const NUM: Record<string, number> = { no: 0, zero: 0, none: 0, one: 1, two: 2, three: 3, four: 4, five: 5 };

/** A budget in cents: "$80", "80 dollars", "budget 120"; null for "no limit"; undefined when none is named. */
export function hearBudget(text: string, asked: boolean): number | null | undefined {
  const t = text.toLowerCase();
  if (/\b(no limit|unlimited|any(thing)?|whatever)\b/.test(t) && (asked || /budget|spend|money|cost/.test(t))) return null;
  const sign = /[$£€]\s*(\d+(?:\.\d{1,2})?)/.exec(t) ?? /\b(\d+(?:\.\d{1,2})?)\s*(?:dollars|bucks|usd)\b/.exec(t);
  if (sign) return dollars(Number(sign[1]));
  const said = /\b(?:budget|spend|afford)\D{0,12}(\d+(?:\.\d{1,2})?)/.exec(t);
  if (said) return dollars(Number(said[1]));
  if (asked) {
    const bare = /^\s*(\d+(?:\.\d{1,2})?)\s*$/.exec(t);
    if (bare) return dollars(Number(bare[1]));
  }
  return undefined;
}

/** A skill level 1 to 5: "skill 3", "level 4", or a bare digit when the question was asked. */
export function hearSkill(text: string, asked: boolean): Skill | null {
  const t = text.toLowerCase();
  const m = /\b(?:skill|level)\s*([1-5])\b/.exec(t) ?? (asked ? /^\s*([1-5])\s*$/.exec(t) : null);
  return m ? (Number(m[1]) as Skill) : null;
}

/** A cap on make-yourself picks: "at most 2 makes", "make only one thing", "no making"; null for "make anything". */
export function hearMaxMakes(text: string): number | null | undefined {
  const t = text.toLowerCase();
  if (/\b(no (making|makes|diy|crafting)|buy everything|nothing to make)\b/.test(t)) return 0;
  if (/\b(no limit on (making|makes)|make anything|any number of makes)\b/.test(t)) return null;
  const m = /\b(?:at most|max(?:imum)?|only|no more than|just)\s+(\d|no|zero|none|one|two|three|four|five)\s+(?:makes?|things? to make|diy|crafts?|projects?)\b/.exec(t);
  if (m) return NUM[m[1]!] ?? Number(m[1]);
  const n = /\bmake (?:only|at most|just) (\d|one|two|three|four|five)\b/.exec(t);
  return n ? (NUM[n[1]!] ?? Number(n[1])) : undefined;
}

/** The parts a message names, best match first, by shared words with each part's label. */
export function hearParts(text: string, parts: readonly { id: string; label: string }[]): string[] {
  const said = new Set(words(text).map(stem));
  return parts
    .map((p) => ({ id: p.id, score: words(p.label).filter((w) => said.has(stem(w))).length }))
    .filter((p) => p.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((p) => p.id);
}

const WANT: [RegExp, Exclude<Tier, "own">][] = [
  [/\b(make|sew|build|craft|diy)\b/, "build"],
  [/\b(alter|modify|change|thrift|upcycle|adapt|dye)\b/, "modify"],
  [/\bbuy\b/, "buy"],
];

export function hear(text: string, s: ChatState): Heard {
  const t = text.toLowerCase().trim();
  const parts = s.reading?.parts ?? [];
  const actions: Action[] = [];

  if (s.stage === "plan" || s.stage === "shop") {
    if (/\b(shop|shopping|list|ingredients)\b/.test(t)) return { actions, command: "shop" };
    if (/\b(cheaper|less money|save money|too (much|expensive))\b/.test(t)) return { actions, command: "cheaper" };
  }

  const current = s.queue[0];
  if (s.stage === "unsure" && current !== undefined) {
    if (/^(yes|yeah|yep|y|correct|right|it is|part of it)\b/.test(t)) return { actions: [{ type: "confirm", partId: current }] };
    if (/^(no|nope|n|not part|wrong)\b/.test(t)) {
      const root = parts.find((p) => p.id === current)?.parent === null;
      return { actions: [root ? { type: "confirm", partId: current } : { type: "remove", partId: current }] };
    }
  }

  const skill = hearSkill(t, s.stage === "skill");
  if (skill !== null) actions.push({ type: "skill", skill });
  const budget = hearBudget(t, s.stage === "budget");
  if (budget !== undefined) actions.push({ type: "budget", cents: budget });
  const makes = hearMaxMakes(t);
  if (makes !== undefined) actions.push({ type: "maxMakes", n: makes });

  const named = makes === undefined ? hearParts(t, parts) : [];
  if (named.length > 0) {
    const ids = /\b(all|both)\b/.test(t) ? named : named.slice(0, 1);
    const negated = /\b(don'?t|do not|no longer|haven'?t)\s+(have|own)\b/.test(t);
    for (const id of ids) {
      if (/\b(remove|drop|delete|not part|isn'?t part|ignore|skip)\b/.test(t)) actions.push({ type: "remove", partId: id });
      else if (negated) actions.push({ type: "own", partId: id, owned: false });
      else if (/\b(have|own|got|already)\b/.test(t)) actions.push({ type: "own", partId: id, owned: true });
      else if (/\b(any way|cheapest|whatever is cheapest)\b/.test(t)) actions.push({ type: "want", partId: id, tier: null });
      else {
        const want = WANT.find(([re]) => re.test(t));
        if (want) actions.push({ type: "want", partId: id, tier: want[1] });
      }
    }
  }
  return { actions };
}
