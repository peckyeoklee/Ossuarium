import type { Tier } from "../../../../packs/costume";
import { isoDatePlus } from "../shopping";
import { OPEN } from "../solve";
import { COUNTRIES, dollars, nextSaturday, type Action, type ChatState } from "./script";

/**
 * Turns a typed message into the same actions the buttons send. It only changes the plan: anything it cannot map
 * comes back empty, and the Necromancer says what it can do. This runs in the browser, free and offline; an AI
 * intent reader can replace it behind the same `hear` signature.
 */

export type Command = "cheaper" | "faster" | "shop" | "change";

export interface Heard {
  actions: Action[];
  command?: Command;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const STOP = new Set(["the", "a", "an", "my", "and", "of", "with", "for", "to", "it", "one", "some", "i", "have", "own", "got"]);
const words = (s: string) => s.toLowerCase().match(/[a-z]+/g)?.filter((w) => !STOP.has(w)) ?? [];
const stem = (w: string) => w.replace(/(es|s)$/, "");

const fromIso = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y!, m! - 1, d!);
};

/** The event date a message names, if any: "31 Oct", "October 31", "2026-12-05", "in 10 days", "next week", "tomorrow". */
export function hearDate(text: string, today: string): string | null {
  const t = text.toLowerCase();
  const base = fromIso(today);
  const isoHit = /\b(\d{4})-(\d{2})-(\d{2})\b/.exec(t);
  if (isoHit) return isoHit[0];
  const rel = /\bin\s+(\d+|a|one|two|three)\s+(day|week|month)s?\b/.exec(t);
  if (rel) {
    const n = { a: 1, one: 1, two: 2, three: 3 }[rel[1]!] ?? Number(rel[1]);
    return isoDatePlus(base, n * { day: 1, week: 7, month: 30 }[rel[2] as "day" | "week" | "month"]);
  }
  if (/\btomorrow\b/.test(t)) return isoDatePlus(base, 1);
  if (/\bnext week\b/.test(t)) return isoDatePlus(base, 7);
  if (/\b(this )?weekend\b|\bsaturday\b/.test(t)) return nextSaturday(today);
  const dm = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTHS.join("|")})[a-z]*\\b`).exec(t);
  const md = new RegExp(`\\b(${MONTHS.join("|")})[a-z]*\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`).exec(t);
  const hit = dm ? { day: Number(dm[1]), month: MONTHS.indexOf(dm[2]!) } : md ? { day: Number(md[2]), month: MONTHS.indexOf(md[1]!) } : null;
  if (!hit || hit.day < 1 || hit.day > 31) return null;
  // The next time that date comes round, this year or next.
  let d = new Date(base.getFullYear(), hit.month, hit.day);
  if (d <= base) d = new Date(base.getFullYear() + 1, hit.month, hit.day);
  return isoDatePlus(d, 0);
}

/** A budget in cents: "$80", "80 dollars", "budget 120", "no limit". */
export function hearBudget(text: string, asked: boolean): number | null {
  const t = text.toLowerCase();
  if (/\b(no limit|unlimited|any(thing)?|whatever)\b/.test(t) && (asked || /budget|spend|money|cost/.test(t))) return OPEN;
  const sign = /[$£€]\s*(\d+(?:\.\d{1,2})?)/.exec(t) ?? /\b(\d+(?:\.\d{1,2})?)\s*(?:dollars|bucks|usd|pounds|euros)\b/.exec(t);
  if (sign) return dollars(Number(sign[1]));
  const said = /\b(?:budget|spend|afford)\D{0,12}(\d+(?:\.\d{1,2})?)/.exec(t);
  if (said) return dollars(Number(said[1]));
  if (asked) {
    const bare = /^\s*(\d+(?:\.\d{1,2})?)\s*$/.exec(t);
    if (bare) return dollars(Number(bare[1]));
  }
  return null;
}

/** Hours a day: "2 hours", "3 hrs a night", "an hour". */
export function hearHours(text: string, asked: boolean): number | null {
  const t = text.toLowerCase();
  if (/\b(an|one) hour\b/.test(t)) return 1;
  const h = /\b(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)\b/.exec(t);
  if (h) return Math.max(1, Math.round(Number(h[1])));
  if (asked) {
    const bare = /^\s*(\d+)\s*$/.exec(t);
    if (bare) return Number(bare[1]);
  }
  return null;
}

const COUNTRY_WORDS: Record<string, string> = {
  ...Object.fromEntries(Object.entries(COUNTRIES).map(([code, name]) => [name.toLowerCase(), code])),
  usa: "US",
  america: "US",
  "united states of america": "US",
  uk: "GB",
  britain: "GB",
  "great britain": "GB",
  england: "GB",
  scotland: "GB",
  wales: "GB",
  holland: "NL",
};

/** A country a message names ("UK", "in Canada", "GB"), as an ISO code. Bare codes count only when the question was asked. */
export function hearCountry(text: string, asked: boolean): string | null {
  const t = ` ${text.toLowerCase().replace(/[^a-z ]/g, " ")} `;
  const named = Object.entries(COUNTRY_WORDS)
    .sort((a, b) => b[0].length - a[0].length)
    .find(([w]) => t.includes(` ${w} `));
  if (named) return named[1];
  const code = /^\s*([A-Za-z]{2})\s*$/.exec(text);
  return asked && code ? code[1]!.toUpperCase() : null;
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

const WANT: [RegExp, Tier][] = [
  [/\b(make|sew|build|craft|diy)\b/, "build"],
  [/\b(alter|modify|change|thrift|upcycle|adapt)\b/, "modify"],
  [/\bbuy\b/, "buy"],
];

export function hear(text: string, s: ChatState): Heard {
  const t = text.toLowerCase().trim();
  const parts = s.read?.parts ?? [];
  const actions: Action[] = [];

  if (s.stage === "plan" || s.stage === "shop") {
    if (/\b(cheaper|less money|save money|too (much|expensive))\b/.test(t)) return { actions, command: "cheaper" };
    if (/\b(faster|quicker|less time|sooner|too (long|slow))\b/.test(t)) return { actions, command: "faster" };
    if (/\b(shop|shopping|list)\b/.test(t)) return { actions, command: "shop" };
  }

  const current = s.queue[0];
  if (s.stage === "unsure" && current !== undefined) {
    if (/^(yes|yeah|yep|y|correct|right|it is|part of it)\b/.test(t)) return { actions: [{ type: "confirm", partId: current }] };
    if (/^(no|nope|n|not part|wrong)\b/.test(t)) {
      const root = parts.find((p) => p.id === current)?.place.parent.value === null;
      return { actions: [root ? { type: "confirm", partId: current } : { type: "remove", partId: current }] };
    }
  }
  if (s.stage === "changes" && current !== undefined) {
    if (/\b(as.is|ready|fine|good|no changes?)\b/.test(t)) return { actions: [{ type: "own", partId: current, owned: "as-is" }] };
    if (/\b(needs?|change|alter|fix|work)\b/.test(t)) return { actions: [{ type: "own", partId: current, owned: "needs-changes" }] };
  }

  const date = hearDate(t, s.today);
  if (date) actions.push({ type: "date", eventDate: date });
  const hours = hearHours(t, s.stage === "hours");
  if (hours !== null) actions.push({ type: "hours", hoursPerDay: hours });
  const budget = hours !== null && !/[$£€]|budget|spend|dollar/.test(t) ? null : hearBudget(t, s.stage === "budget");
  if (budget !== null) actions.push({ type: "budget", cents: budget });

  const country = hearCountry(text, s.stage === "country");
  if (country) actions.push({ type: "country", code: country });

  const named = hearParts(t, parts);
  if (named.length > 0) {
    const ids = /\b(all|both)\b/.test(t) ? named : named.slice(0, 1);
    const negated = /\b(don'?t|do not|no longer|haven'?t)\s+(have|own)\b/.test(t);
    for (const id of ids) {
      if (/\b(remove|drop|delete|not part|isn'?t part|ignore|skip)\b/.test(t)) actions.push({ type: "remove", partId: id });
      else if (negated) actions.push({ type: "own", partId: id, owned: "no" });
      else if (/\b(have|own|got|already)\b/.test(t)) actions.push({ type: "own", partId: id, owned: /\b(needs?|change|alter|fix)\b/.test(t) ? "needs-changes" : "as-is" });
      else {
        const want = WANT.find(([re]) => re.test(t));
        if (want) actions.push({ type: "want", partId: id, tier: want[1] });
      }
    }
  }
  if (actions.length === 0 && (s.stage === "plan" || s.stage === "shop") && /\b(change|swap|different)\b/.test(t)) return { actions, command: "change" };
  return { actions };
}
