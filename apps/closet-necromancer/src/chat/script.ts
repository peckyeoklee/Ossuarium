import { toParts } from "../../../../core/vision";
import pack, { lanternWitch, type CostumeAttrs, type Found, type Owned, type Tier } from "../../../../packs/costume";
import { daysUntil, isoDatePlus } from "../shopping";
import { OPEN, type Reading } from "../solve";

/**
 * The Necromancer's conversation as a pure state machine. The screen dispatches events (a button, a typed
 * message turned into actions, a photo reading finishing) and renders the log. Nothing here waits or fetches.
 */

export type Stage = "photo" | "reading" | "date" | "budget" | "hours" | "country" | "waiting" | "hunting" | "unsure" | "owned" | "changes" | "plan" | "pickPart" | "pickWay" | "shop";

export interface Answers {
  eventDate?: string;
  /** Cents; OPEN for no limit. */
  budget?: number;
  hoursPerDay?: number;
  /** ISO 3166-1 alpha-2: shops must ship here. Asked, never assumed. */
  country?: string;
}

export interface Choice {
  label: string;
  event: ChatEvent;
}

export type Widget =
  | { kind: "start" }
  | { kind: "choices"; choices: Choice[]; date?: boolean }
  | { kind: "photo"; url: string }
  | { kind: "reading" }
  | { kind: "dissection" }
  | { kind: "unsure"; partId: string; removable: boolean }
  | { kind: "owned" }
  | { kind: "hunt" }
  | { kind: "plan"; read: Reading; answers: Required<Answers> }
  | { kind: "shop"; read: Reading; answers: Required<Answers> };

export interface Msg {
  id: number;
  from: "necro" | "you";
  text: string;
  widget?: Widget;
}

export interface ChatState {
  stage: Stage;
  log: Msg[];
  read: Reading | null;
  reading: "idle" | "busy" | "done";
  answers: Answers;
  /** Unsure parts still to ask about, then owned parts to ask "as-is or needs changes" about. */
  queue: string[];
  /** The part being changed in the pickPart → pickWay detour. */
  changing: string | null;
  today: string;
  /** The browser's country, offered first when asking; null when it cannot be told. */
  home: string | null;
  /** Shop searches by part: started, then done (with or without matches). */
  hunt: Record<string, "busy" | "done">;
}

/** What a button or a typed message can do. Typed text is turned into these by `intent.ts`. */
export type Action =
  | { type: "date"; eventDate: string }
  | { type: "budget"; cents: number }
  | { type: "hours"; hoursPerDay: number }
  | { type: "country"; code: string }
  | { type: "own"; partId: string; owned: Owned }
  | { type: "remove"; partId: string }
  | { type: "want"; partId: string; tier: Tier }
  | { type: "confirm"; partId: string };

export type ChatEvent =
  | { type: "photo"; url: string; label: string }
  | { type: "readDone"; read: Reading }
  | { type: "readFailed"; error: string }
  | { type: "say"; text: string; actions: Action[] }
  | { type: "tap"; label: string; actions: Action[] }
  | { type: "quiet"; actions: Action[] }
  | { type: "ownedDone" }
  | { type: "changePart" }
  | { type: "pickPart"; partId: string }
  | { type: "shop" }
  | { type: "backToPlan" }
  | { type: "replan"; label: string; cents: number }
  | { type: "noop"; label: string; reply: string }
  | { type: "huntStart"; partIds: string[] }
  | { type: "found"; partId: string; found: Found[] }
  | { type: "chooseMatch"; partId: string; index: number };

export const line = {
  intro:
    "Greetings, mortal. Show me the costume you wish to raise, and I shall tell you the cheapest way to have it ready by your event: what to buy, what you already own, what to alter and what to make.",
  reading: "Ahh… I am peering into its bones. This takes about 20 seconds.",
  date: "While the spirits work: when is your event?",
  budget: "How much coin can you spare for it?",
  hours: "And how many hours each evening can you give to the ritual?",
  country: "Last thing: where shall I find shops that ship to you?",
  hunting: "Now I hunt the shops for pieces that look like yours…",
  waiting: "The bones are almost laid bare…",
  failed: (e: string) => `The spirits would not speak: ${e}. Try another picture.`,
  reveal: (n: number) => `Behold. I see ${n} ${n === 1 ? "part" : "parts"}.`,
  unsure: (label: string) => `This one is murky. Is the ${lower(label)} part of your costume?`,
  unsureRoot: (label: string) => `This one is murky. Is this the ${lower(label)}?`,
  owned: "Now tap anything you already own. Those cost you nothing.",
  changes: (label: string) => `Your ${lower(label)}: ready as it is, or does it need changing?`,
  plan: "Here is my prescription.",
  replan: "Done. Here is the new mix.",
  pickPart: "Which part shall we change?",
  pickWay: (label: string) => `How would you like the ${lower(label)}?`,
  shop: "Your list of ingredients. Gather these and the costume rises.",
  noted: "Noted.",
  unknown:
    "My powers have limits, mortal. I can only change the plan: try \"I have boots\", \"budget $80\", \"event on 31 Oct\", \"2 hours a night\" or \"I'd rather make the hat\".",
};

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromIso = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y!, m! - 1, d!);
};

/** The coming Saturday, at least two days away so there is time to make something. */
export function nextSaturday(today: string): string {
  const d = fromIso(today);
  const ahead = (6 - d.getDay() + 7) % 7;
  return isoDatePlus(d, ahead < 2 ? ahead + 7 : ahead);
}

export const dollars = (n: number) => Math.round(n * 100);

const tap = (label: string, ...actions: Action[]): Choice => ({ label, event: { type: "tap", label, actions } });

export const dateChoices = (today: string): Choice[] => [
  tap("This weekend", { type: "date", eventDate: nextSaturday(today) }),
  tap("In 2 weeks", { type: "date", eventDate: isoDatePlus(fromIso(today), 14) }),
  tap("In a month", { type: "date", eventDate: isoDatePlus(fromIso(today), 30) }),
];
const budgetChoices: Choice[] = [
  tap("$50", { type: "budget", cents: dollars(50) }),
  tap("$100", { type: "budget", cents: dollars(100) }),
  tap("$200", { type: "budget", cents: dollars(200) }),
  tap("No limit", { type: "budget", cents: OPEN }),
];
/** Countries offered as chips; any other can be typed. */
export const COUNTRIES: Record<string, string> = {
  US: "United States",
  GB: "United Kingdom",
  CA: "Canada",
  AU: "Australia",
  NZ: "New Zealand",
  IE: "Ireland",
  DE: "Germany",
  FR: "France",
  NL: "Netherlands",
  ES: "Spain",
  IT: "Italy",
  SE: "Sweden",
  IN: "India",
  SG: "Singapore",
  JP: "Japan",
  MX: "Mexico",
  BR: "Brazil",
  ZA: "South Africa",
};
export const countryChoices = (home: string | null): Choice[] =>
  [...new Set([...(home ? [home] : []), "US", "GB", "CA", "AU"])].slice(0, 5).map((c) => tap(COUNTRIES[c] ?? c, { type: "country", code: c }));

/** The country in a browser language tag such as "en-GB", if it has one. */
export const countryOf = (locale: string | undefined): string | null => {
  const m = /[-_]([A-Za-z]{2})\b/.exec(locale ?? "");
  return m ? m[1]!.toUpperCase() : null;
};

const hoursChoices: Choice[] = [1, 2, 3, 4].map((h) => tap(h === 4 ? "4+ hrs" : `${h} hr${h === 1 ? "" : "s"}`, { type: "hours", hoursPerDay: h }));

export function initial(today: Date, home: string | null = null): ChatState {
  return {
    stage: "photo",
    log: [{ id: 0, from: "necro", text: line.intro, widget: { kind: "start" } }],
    read: null,
    reading: "idle",
    answers: {},
    queue: [],
    changing: null,
    today: iso(today),
    home,
    hunt: {},
  };
}

/** The drawn lantern witch, read from the pack's fixture instead of the AI. */
export const witchReading = (): Reading => ({
  frame: lanternWitch.frame,
  parts: lanternWitch.parts,
  confirmed: new Set(),
  seeded: true,
  source: "drawn by hand",
});

export const partsOf = (read: Reading) => toParts(read.parts);
const labelOf = (read: Reading, id: string) => read.parts.find((p) => p.id === id)?.label ?? id;
const isRoot = (read: Reading, id: string) => read.parts.find((p) => p.id === id)?.place.parent.value === null;
const tiersFor = (read: Reading, id: string): readonly Tier[] => {
  const category = read.parts.find((p) => p.id === id)?.category;
  return pack.taxonomy.find((c) => c.id === category)?.tiers ?? [];
};

export const complete = (a: Answers): a is Required<Answers> =>
  a.eventDate !== undefined && a.budget !== undefined && a.hoursPerDay !== undefined && a.country !== undefined;

// ---- reading changes -------------------------------------------------------------------------------------

/** Removes a part the reader got wrong; its children move up to its parent. The root cannot be removed. */
export function removePart(r: Reading, id: string): Reading {
  const gone = r.parts.find((p) => p.id === id);
  if (!gone || gone.place.parent.value === null) return r;
  const up = gone.place.parent.value;
  const parts = r.parts
    .filter((p) => p.id !== id)
    .map((p) => (p.place.parent.value === id ? { ...p, place: { ...p.place, parent: { value: up, told: "stated" as const, confidence: 1 } } } : p));
  return { ...r, parts, confirmed: new Set([...r.confirmed].filter((c) => c !== id)) };
}

const patch = (r: Reading, id: string, attrs: Partial<CostumeAttrs>): Reading => ({
  ...r,
  parts: r.parts.map((p) => (p.id === id ? { ...p, attrs: { ...p.attrs, ...attrs } } : p)),
});

export const setOwned = (r: Reading, id: string, owned: Owned) => patch(r, id, owned === "no" ? { owned, want: undefined } : { owned });
export const confirmPart = (r: Reading, id: string): Reading => ({ ...r, confirmed: new Set([...r.confirmed, id]) });
const setWant = (r: Reading, id: string, tier: Tier) =>
  tier === "own" ? patch(r, id, { owned: r.parts.find((p) => p.id === id)?.attrs.owned === "needs-changes" ? "needs-changes" : "as-is", want: "own" }) : patch(r, id, { want: tier });

// ---- the machine -----------------------------------------------------------------------------------------

function say(s: ChatState, from: Msg["from"], text: string, widget?: Widget): ChatState {
  const id = (s.log[s.log.length - 1]?.id ?? 0) + 1;
  return { ...s, log: [...s.log, { id, from, text, ...(widget ? { widget } : {}) }] };
}

function apply(s: ChatState, a: Action): ChatState {
  switch (a.type) {
    case "date":
      return { ...s, answers: { ...s.answers, eventDate: a.eventDate } };
    case "budget":
      return { ...s, answers: { ...s.answers, budget: a.cents } };
    case "hours":
      return { ...s, answers: { ...s.answers, hoursPerDay: Math.min(12, Math.max(1, Math.round(a.hoursPerDay))) } };
    case "country":
      return /^[A-Z]{2}$/.test(a.code) ? { ...s, answers: { ...s.answers, country: a.code } } : s;
    default:
      if (!s.read || !s.read.parts.some((p) => p.id === a.partId)) return s;
      if (a.type === "own") return { ...s, read: setOwned(s.read, a.partId, a.owned) };
      if (a.type === "remove") return { ...s, read: removePart(s.read, a.partId), queue: s.queue.filter((q) => q !== a.partId) };
      if (a.type === "confirm") return { ...s, read: confirmPart(s.read, a.partId), queue: s.queue.filter((q) => q !== a.partId) };
      return { ...s, read: setWant(s.read, a.partId, a.tier) };
  }
}

/** Asks the next question the state is missing, or moves the conversation on. */
function next(s: ChatState): ChatState {
  if (s.stage === "photo") return s;
  if (s.answers.eventDate === undefined) return ask(s, "date", line.date, { kind: "choices", choices: dateChoices(s.today), date: true });
  if (s.answers.budget === undefined) return ask(s, "budget", line.budget, { kind: "choices", choices: budgetChoices });
  if (s.answers.hoursPerDay === undefined) return ask(s, "hours", line.hours, { kind: "choices", choices: hoursChoices });
  if (s.answers.country === undefined) return ask(s, "country", line.country, { kind: "choices", choices: countryChoices(s.home) });
  if (!s.read) return s.stage === "waiting" ? s : say({ ...s, stage: "waiting" }, "necro", line.waiting, { kind: "reading" });
  if (["reading", "date", "budget", "hours", "country", "waiting"].includes(s.stage)) return reveal(s);
  return s;
}

function ask(s: ChatState, stage: Stage, text: string, widget: Widget): ChatState {
  return s.stage === stage ? s : say({ ...s, stage }, "necro", text, widget);
}

function reveal(s: ChatState): ChatState {
  const read = s.read!;
  const unsure = partsOf(read)
    .filter((p) => p.needsConfirmation && !read.confirmed.has(p.id))
    .map((p) => p.id);
  const shown = say({ ...s, queue: unsure }, "necro", line.reveal(read.parts.length), { kind: "dissection" });
  return askUnsure(shown);
}

function askUnsure(s: ChatState): ChatState {
  const id = s.queue[0];
  if (id === undefined) return say({ ...s, stage: "owned" }, "necro", line.owned, { kind: "owned" });
  const read = s.read!;
  const removable = !isRoot(read, id);
  return say({ ...s, stage: "unsure" }, "necro", removable ? line.unsure(labelOf(read, id)) : line.unsureRoot(labelOf(read, id)), {
    kind: "unsure",
    partId: id,
    removable,
  });
}

/** After owned parts are tapped, asks "as-is or needs changes" only where the answer changes the options. */
function startChanges(s: ChatState): ChatState {
  const read = s.read!;
  const queue = read.parts.filter((p) => p.attrs.owned !== "no" && tiersFor(read, p.id).includes("modify")).map((p) => p.id);
  return askChanges({ ...s, queue });
}

function askChanges(s: ChatState): ChatState {
  const id = s.queue[0];
  if (id === undefined) return huntOrPlan(s);
  return say({ ...s, stage: "changes" }, "necro", line.changes(labelOf(s.read!, id)), {
    kind: "choices",
    choices: [tap("Ready as-is", { type: "own", partId: id, owned: "as-is" }), tap("Needs changes", { type: "own", partId: id, owned: "needs-changes" })],
  });
}

function showPlan(s: ChatState, text: string): ChatState {
  if (!s.read || !complete(s.answers)) return s;
  return say({ ...s, stage: "plan", queue: [], changing: null }, "necro", text, { kind: "plan", read: s.read, answers: s.answers });
}

/** Waits for the shop searches still running before the first plan, so live prices are in it. */
function huntOrPlan(s: ChatState): ChatState {
  const busy = Object.values(s.hunt).some((h) => h === "busy");
  return busy ? say({ ...s, stage: "hunting" }, "necro", line.hunting, { kind: "hunt" }) : showPlan(s, line.plan);
}

/** Any change once the plan is showing re-plans with the new reading and answers. */
const replan = (s: ChatState) => showPlan(s, line.replan);

const WAY_LABEL = Object.fromEntries(Object.entries(pack.tiers).map(([k, v]) => [k, v.label])) as Record<Tier, string>;

export function reduce(s: ChatState, e: ChatEvent): ChatState {
  switch (e.type) {
    case "photo": {
      if (s.stage !== "photo") return s;
      const started = say(say({ ...s, stage: "reading", reading: "busy", read: null }, "you", e.label, { kind: "photo", url: e.url }), "necro", line.reading);
      return next(started);
    }
    case "readDone": {
      const done = { ...s, read: e.read, reading: "done" as const };
      return s.stage === "waiting" ? reveal(done) : done;
    }
    case "readFailed":
      return say({ ...s, stage: "photo", reading: "idle", read: null }, "necro", line.failed(e.error), { kind: "start" });
    case "tap":
    case "say": {
      const heard = say(s, "you", e.type === "say" ? e.text : e.label);
      if (e.actions.length === 0) return say(heard, "necro", line.unknown);
      const applied = e.actions.reduce(apply, heard);
      return after(s, applied, e.actions);
    }
    case "quiet":
      return e.actions.reduce(apply, s);
    case "ownedDone": {
      if (s.stage !== "owned") return s;
      const read = s.read!;
      const owned = read.parts.filter((p) => p.attrs.owned !== "no").map((p) => p.label);
      return startChanges(say(s, "you", owned.length ? `I own the ${owned.map(lower).join(", ")}` : "I own none of it"));
    }
    case "changePart":
      if (s.stage !== "plan") return s;
      return say({ ...say(s, "you", "Change a part"), stage: "pickPart" }, "necro", line.pickPart, {
        kind: "choices",
        choices: s.read!.parts.map((p) => ({ label: p.label, event: { type: "pickPart", partId: p.id } })),
      });
    case "pickPart": {
      if (s.stage !== "pickPart" || !s.read) return s;
      const read = s.read;
      const id = e.partId;
      const ways = tiersFor(read, id).map((t) => tap(WAY_LABEL[t], { type: "want", partId: id, tier: t }));
      const choices = isRoot(read, id) ? ways : [...ways, tap("Not part of it", { type: "remove", partId: id })];
      return say({ ...say(s, "you", labelOf(read, id)), stage: "pickWay", changing: id }, "necro", line.pickWay(labelOf(read, id)), { kind: "choices", choices });
    }
    case "replan":
      if (s.stage !== "plan") return s;
      return replan(apply(say(s, "you", e.label), { type: "budget", cents: e.cents }));
    case "noop":
      return say(say(s, "you", e.label), "necro", e.reply);
    case "shop":
      if (s.stage !== "plan" || !s.read || !complete(s.answers)) return s;
      return say({ ...say(s, "you", "Show me the shopping list"), stage: "shop" }, "necro", line.shop, { kind: "shop", read: s.read, answers: s.answers });
    case "backToPlan":
      return s.stage === "shop" ? showPlan(say(s, "you", "Back to the plan"), line.plan) : s;
    case "huntStart":
      return { ...s, hunt: { ...s.hunt, ...Object.fromEntries(e.partIds.filter((id) => !s.hunt[id]).map((id) => [id, "busy" as const])) } };
    case "found": {
      const hunt = { ...s.hunt, [e.partId]: "done" as const };
      const read = s.read && s.read.parts.some((p) => p.id === e.partId) ? patch(s.read, e.partId, { found: e.found }) : s.read;
      const updated = { ...s, hunt, read };
      return s.stage === "hunting" && !Object.values(hunt).includes("busy") ? showPlan(updated, line.plan) : updated;
    }
    case "chooseMatch": {
      if (s.stage !== "plan" || !s.read) return s;
      const part = s.read.parts.find((p) => p.id === e.partId);
      const found = part?.attrs.found;
      const pick = found?.[e.index];
      if (!part || !found || !pick || e.index === 0) return s;
      const reordered = [pick, ...found.filter((_, i) => i !== e.index)];
      // Picking a listing means "buy this one", so the plan keeps it even when making the part would be cheaper.
      return replan({ ...say(s, "you", `I'd rather have "${pick.title}"`), read: patch(s.read, e.partId, { found: reordered, want: "buy" }) });
    }
  }
}

/** Moves the conversation on after actions, depending on where it was. */
function after(before: ChatState, s: ChatState, actions: Action[]): ChatState {
  const did = (t: Action["type"]) => actions.some((a) => a.type === t);
  switch (before.stage) {
    case "photo":
      return say(s, "necro", "Noted. Now show me the costume.");
    case "reading":
    case "date":
    case "budget":
    case "hours":
    case "country":
    case "waiting": {
      const moved = next(s);
      return moved.log.length === s.log.length ? say(s, "necro", line.noted) : moved;
    }
    case "unsure": {
      const current = before.queue[0];
      // "yes"/"no" typed here arrive as confirm/remove of the current part; anything else just updates the reading.
      const settled = current !== undefined && !s.queue.includes(current);
      return settled ? askUnsure(s) : s;
    }
    case "owned":
    case "hunting":
      return s;
    case "changes": {
      const current = before.queue[0];
      return did("own") && current !== undefined ? askChanges({ ...s, queue: s.queue.filter((q) => q !== current) }) : s;
    }
    case "pickPart":
    case "pickWay":
    case "plan":
    case "shop":
      return replan(s);
  }
}

/** Settings and limits for a finished set of answers. */
export function settingsOf(a: Required<Answers>, today: string) {
  return { daysLeft: daysUntil(a.eventDate, fromIso(today)), hoursPerDay: a.hoursPerDay };
}
