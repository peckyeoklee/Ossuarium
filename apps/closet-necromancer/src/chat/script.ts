import type { Price, Skill } from "../../../../core/index";
import pack, { type Tier } from "../../../../packs/costume";
import { removePart, type Reading } from "../reading";
import type { Choices } from "../solve";

/**
 * The Necromancer's conversation as a pure state machine. The screen dispatches events (a button, a typed message
 * turned into actions, a reading finishing) and renders the log. Nothing here waits or fetches.
 * There is no time dimension: the questions are skill and budget, never dates or hours.
 */

export type Stage = "photo" | "skill" | "budget" | "waiting" | "unsure" | "owned" | "plan" | "shop";

export interface Choice {
  label: string;
  event: ChatEvent;
}

/** A plan or shopping list as it stood when it was posted. */
export interface Snapshot {
  reading: Reading;
  choices: Choices;
  listings: Record<string, Price>;
}

export type Widget =
  | { kind: "start" }
  | { kind: "choices"; choices: Choice[] }
  | { kind: "photo"; url: string }
  | { kind: "reading" }
  | { kind: "dissection" }
  | { kind: "unsure"; partId: string; removable: boolean }
  | { kind: "owned" }
  | { kind: "plan"; at: Snapshot }
  | { kind: "shop"; at: Snapshot };

export interface Msg {
  id: number;
  from: "necro" | "you";
  text: string;
  widget?: Widget;
}

export interface ChatState {
  stage: Stage;
  log: Msg[];
  reading: Reading | null;
  status: "idle" | "busy" | "done";
  /** skill and budget are asked; `asked` records which answers came in (budget may be "no limit"). */
  choices: Choices;
  asked: { skill: boolean; budget: boolean };
  /** Unsure parts still to ask about. */
  queue: string[];
  /** Shop listings found for parts, by price key (listing:<part id>). */
  listings: Record<string, Price>;
  /** Where shops must ship, for live listings. Asked, never assumed. */
  country: string | null;
}

/** What a button or a typed message can do. Typed text is turned into these by `intent.ts`. */
export type Action =
  | { type: "skill"; skill: Skill }
  | { type: "budget"; cents: number | null }
  | { type: "maxMakes"; n: number | null }
  | { type: "own"; partId: string; owned: boolean }
  | { type: "remove"; partId: string }
  | { type: "want"; partId: string; tier: Exclude<Tier, "own"> | null }
  | { type: "confirm"; partId: string }
  | { type: "country"; code: string };

export type ChatEvent =
  | { type: "photo"; url: string; label: string }
  | { type: "readDone"; reading: Reading }
  | { type: "readFailed"; error: string }
  | { type: "say"; text: string; actions: Action[]; reply?: string }
  | { type: "tap"; label: string; actions: Action[] }
  | { type: "quiet"; actions: Action[] }
  | { type: "ownedDone" }
  | { type: "shop" }
  | { type: "backToPlan" }
  | { type: "listing"; key: string; price: Price };

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

export const line = {
  intro:
    "Greetings, mortal. Show me the costume you wish to raise, and I shall tell you the cheapest way to get it: what to buy, what you already own, what to change and what to make.",
  reading: "Ahh… I am peering into its bones.",
  skill: "While the spirits work: what can your hands do?",
  budget: "How much coin can you spare for it?",
  waiting: "The bones are almost laid bare…",
  failed: (e: string) => `The spirits would not speak: ${e}. Try another picture.`,
  reveal: (n: number) => `Behold. I see ${n} ${n === 1 ? "part" : "parts"}.`,
  unsure: (label: string) => `This one is murky. Is the ${lower(label)} part of your costume?`,
  unsureRoot: (label: string) => `This one is murky. Is this the ${lower(label)}?`,
  owned: "Now tap anything you already own. Those cost you nothing.",
  plan: "Here is my prescription.",
  replan: "Done. Here is the new mix.",
  shop: "Your list of ingredients. Gather these and the costume rises.",
  noted: "Noted.",
  unknown:
    'My powers have limits, mortal. Try "I have the boots", "budget $80", "skill 3", "at most 1 make", "I\'d rather make the hat", "remove the bracelet" or "shopping list".',
};

export const dollars = (n: number) => Math.round(n * 100);

const tap = (label: string, ...actions: Action[]): Choice => ({ label, event: { type: "tap", label, actions } });

export const skillChoices: Choice[] = ([1, 2, 3, 4, 5] as const).map((s) => tap(`${s} · ${pack.skillScale[s].label}`, { type: "skill", skill: s }));
export const budgetChoices: Choice[] = [
  tap("$50", { type: "budget", cents: dollars(50) }),
  tap("$100", { type: "budget", cents: dollars(100) }),
  tap("$200", { type: "budget", cents: dollars(200) }),
  tap("No limit", { type: "budget", cents: null }),
];

export function initial(): ChatState {
  return {
    stage: "photo",
    log: [{ id: 0, from: "necro", text: line.intro, widget: { kind: "start" } }],
    reading: null,
    status: "idle",
    choices: { skill: 1, own: [], want: {}, confirmed: [] },
    asked: { skill: false, budget: false },
    queue: [],
    listings: {},
    country: null,
  };
}

const labelOf = (r: Reading, id: string) => r.parts.find((p) => p.id === id)?.label ?? id;
const isRoot = (r: Reading, id: string) => r.parts.find((p) => p.id === id)?.parent === null;

function say(s: ChatState, from: Msg["from"], text: string, widget?: Widget): ChatState {
  const id = (s.log[s.log.length - 1]?.id ?? 0) + 1;
  return { ...s, log: [...s.log, { id, from, text, ...(widget ? { widget } : {}) }] };
}

const without = (list: string[], id: string) => list.filter((x) => x !== id);

export function apply(s: ChatState, a: Action): ChatState {
  const c = s.choices;
  switch (a.type) {
    case "skill":
      return { ...s, choices: { ...c, skill: a.skill }, asked: { ...s.asked, skill: true } };
    case "budget": {
      const { budget: _old, ...rest } = c;
      return { ...s, choices: a.cents === null ? rest : { ...rest, budget: a.cents }, asked: { ...s.asked, budget: true } };
    }
    case "country":
      return /^[A-Z]{2}$/.test(a.code) ? { ...s, country: a.code } : s;
    case "maxMakes": {
      const { maxMakes: _old, ...rest } = c;
      return { ...s, choices: a.n === null ? rest : { ...rest, maxMakes: Math.max(0, Math.round(a.n)) } };
    }
    default: {
      const r = s.reading;
      if (!r || !r.parts.some((p) => p.id === a.partId)) return s;
      if (a.type === "own") return { ...s, choices: { ...c, own: a.owned ? [...without(c.own, a.partId), a.partId] : without(c.own, a.partId) } };
      if (a.type === "confirm") return { ...s, choices: { ...c, confirmed: [...without(c.confirmed, a.partId), a.partId] }, queue: without(s.queue, a.partId) };
      if (a.type === "remove") {
        const { [a.partId]: _gone, ...want } = c.want;
        return { ...s, reading: removePart(r, a.partId), queue: without(s.queue, a.partId), choices: { ...c, own: without(c.own, a.partId), want } };
      }
      const { [a.partId]: _old, ...want } = c.want;
      // Wanting a way to get it means you do not use your own.
      return { ...s, choices: { ...c, want: a.tier ? { ...want, [a.partId]: a.tier } : want, own: a.tier ? without(c.own, a.partId) : c.own } };
    }
  }
}

function ask(s: ChatState, stage: Stage, text: string, widget: Widget): ChatState {
  return s.stage === stage ? s : say({ ...s, stage }, "necro", text, widget);
}

/** Asks the next question the state is missing, or moves on to the parts. */
function next(s: ChatState): ChatState {
  if (!s.asked.skill) return ask(s, "skill", line.skill, { kind: "choices", choices: skillChoices });
  if (!s.asked.budget) return ask(s, "budget", line.budget, { kind: "choices", choices: budgetChoices });
  if (!s.reading) return s.stage === "waiting" ? s : say({ ...s, stage: "waiting" }, "necro", line.waiting, { kind: "reading" });
  return reveal(s);
}

function reveal(s: ChatState): ChatState {
  const r = s.reading!;
  const unsure = r.parts.filter((p) => p.needsConfirm && !s.choices.confirmed.includes(p.id)).map((p) => p.id);
  return askUnsure(say({ ...s, queue: unsure }, "necro", line.reveal(r.parts.length), { kind: "dissection" }));
}

function askUnsure(s: ChatState): ChatState {
  const id = s.queue[0];
  if (id === undefined) return say({ ...s, stage: "owned" }, "necro", line.owned, { kind: "owned" });
  const r = s.reading!;
  const removable = !isRoot(r, id);
  return say({ ...s, stage: "unsure" }, "necro", removable ? line.unsure(labelOf(r, id)) : line.unsureRoot(labelOf(r, id)), { kind: "unsure", partId: id, removable });
}

const snapshot = (s: ChatState): Snapshot => ({ reading: s.reading!, choices: s.choices, listings: s.listings });

function showPlan(s: ChatState, text: string): ChatState {
  if (!s.reading) return s;
  return say({ ...s, stage: "plan", queue: [] }, "necro", text, { kind: "plan", at: snapshot(s) });
}

export function reduce(s: ChatState, e: ChatEvent): ChatState {
  switch (e.type) {
    case "photo": {
      if (s.stage !== "photo") return s;
      const started = say(say({ ...s, status: "busy", reading: null }, "you", e.label, { kind: "photo", url: e.url }), "necro", line.reading);
      return next({ ...started, stage: "waiting" });
    }
    case "readDone": {
      const done = { ...s, reading: e.reading, status: "done" as const };
      return s.stage === "waiting" ? next(done) : done;
    }
    case "readFailed": {
      const fresh = initial();
      return say({ ...fresh, log: s.log, choices: s.choices, asked: s.asked, country: s.country }, "necro", line.failed(e.error), { kind: "start" });
    }
    case "tap":
    case "say": {
      const heard = say(s, "you", e.type === "say" ? e.text : e.label);
      if (e.type === "say" && e.reply) return say(heard, "necro", e.reply);
      if (e.actions.length === 0) return say(heard, "necro", line.unknown);
      return after(s, e.actions.reduce(apply, heard));
    }
    case "quiet":
      return e.actions.reduce(apply, s);
    case "ownedDone": {
      if (s.stage !== "owned" || !s.reading) return s;
      const owned = s.reading.parts.filter((p) => s.choices.own.includes(p.id)).map((p) => lower(p.label));
      return showPlan(say(s, "you", owned.length ? `I own the ${owned.join(", ")}` : "I own none of it"), line.plan);
    }
    case "shop":
      if (s.stage !== "plan" || !s.reading) return s;
      return say({ ...say(s, "you", "Show me the shopping list"), stage: "shop" }, "necro", line.shop, { kind: "shop", at: snapshot(s) });
    case "backToPlan":
      return s.stage === "shop" ? showPlan(say(s, "you", "Back to the plan"), line.plan) : s;
    case "listing": {
      const listed = { ...s, listings: { ...s.listings, [e.key]: e.price } };
      return s.stage === "plan" ? showPlan(listed, line.replan) : listed;
    }
  }
}

/** Moves the conversation on after actions, depending on where it was. */
function after(s: ChatState, applied: ChatState): ChatState {
  switch (s.stage) {
    case "photo":
      return say(applied, "necro", "Noted. Now show me the costume.");
    case "skill":
    case "budget":
    case "waiting": {
      const moved = next(applied);
      return moved.log.length === applied.log.length ? say(applied, "necro", line.noted) : moved;
    }
    case "unsure": {
      const current = s.queue[0];
      const settled = current !== undefined && !applied.queue.includes(current);
      return settled ? askUnsure(applied) : applied;
    }
    case "owned":
      return applied;
    case "plan":
    case "shop":
      return showPlan(applied, line.replan);
  }
}
