import { describe, expect, it } from "vitest";
import { OPEN } from "../solve";
import { hear, hearBudget, hearCountry, hearDate, hearHours, hearParts } from "./intent";
import { dollars, initial, line, nextSaturday, partsOf, reduce, witchReading, type ChatEvent, type ChatState } from "./script";

const TODAY = new Date(2026, 10, 26); // Thu 26 Nov 2026
const run = (events: ChatEvent[], from = initial(TODAY)) => events.reduce(reduce, from);
const last = (s: ChatState) => s.log[s.log.length - 1]!;
const tap = (s: ChatState, label: string): ChatState => {
  const w = [...s.log].reverse().find((m) => m.widget)?.widget;
  const c = w?.kind === "choices" ? w.choices.find((x) => x.label === label) : undefined;
  if (!c) throw new Error(`no "${label}" choice at ${s.stage}`);
  return reduce(s, c.event);
};
/** The witch with nothing owned yet, as a fresh photo reading would be. */
const fresh = () => {
  const r = witchReading();
  return { ...r, parts: r.parts.map((p) => ({ ...p, attrs: { ...p.attrs, owned: "no" as const } })) };
};
const photo: ChatEvent = { type: "photo", url: "", label: "The drawn lantern witch" };
const answered = (s: ChatState) => tap(tap(tap(tap(s, "In 2 weeks"), "$100"), "2 hrs"), "United States");
/** Says yes to every unsure part. */
const settle = (s: ChatState) => {
  while (s.stage === "unsure") s = reduce(s, { type: "tap", label: "Yes", actions: [{ type: "confirm", partId: s.queue[0]! }] });
  return s;
};

describe("the Necromancer's conversation", () => {
  it("asks date, budget and hours while the photo is read, then reveals the dissection", () => {
    let s = run([photo]);
    expect(s.stage).toBe("date");
    expect(s.reading).toBe("busy");
    expect(s.log.map((m) => m.text)).toContain(line.reading);
    s = answered(s);
    expect(s.answers).toEqual({ eventDate: "2026-12-10", budget: dollars(100), hoursPerDay: 2, country: "US" });
    expect(s.stage).toBe("waiting");
    s = reduce(s, { type: "readDone", read: witchReading() });
    expect(s.log.some((m) => m.widget?.kind === "dissection")).toBe(true);
  });

  it("reveals as soon as the last question is answered when the reading came back first", () => {
    let s = run([photo, { type: "readDone", read: witchReading() }]);
    expect(s.stage).toBe("date");
    s = answered(s);
    expect(s.log.some((m) => m.widget?.kind === "reading")).toBe(false);
    expect(["unsure", "owned"]).toContain(s.stage);
  });

  it("asks only about the unsure parts, then which parts are owned", () => {
    const read = witchReading();
    const unsure = partsOf(read).filter((p) => p.needsConfirmation).map((p) => p.id);
    let s = answered(run([photo, { type: "readDone", read }]));
    const asked = s.log.filter((m) => m.widget?.kind === "unsure").length;
    expect(asked).toBe(unsure.length > 0 ? 1 : 0);
    s = settle(s);
    expect(s.log.filter((m) => m.widget?.kind === "unsure")).toHaveLength(unsure.length);
    expect(s.stage).toBe("owned");
  });

  it("removing an unsure part takes it out of the reading", () => {
    const read = witchReading();
    const target = partsOf(read).find((p) => p.needsConfirmation && p.place.parent.value !== null);
    if (!target) return;
    let s = answered(run([photo, { type: "readDone", read }]));
    for (let i = 0; i < 20 && s.queue[0] !== target.id; i++) s = reduce(s, { type: "tap", label: "Yes", actions: [{ type: "confirm", partId: s.queue[0]! }] });
    s = reduce(s, { type: "tap", label: "No", actions: [{ type: "remove", partId: target.id }] });
    expect(s.read!.parts.some((p) => p.id === target.id)).toBe(false);
  });

  it("taps on the photo mark parts owned without chatter, and only alterable owned parts get a follow-up", () => {
    let s = settle(answered(run([photo, { type: "readDone", read: fresh() }])));
    const before = s.log.length;
    s = reduce(s, { type: "quiet", actions: [{ type: "own", partId: "boots", owned: "as-is" }] });
    expect(s.log.length).toBe(before);
    s = reduce(s, { type: "ownedDone" });
    expect(last(s).text).toMatch(/boots/i);
    expect(s.stage).toBe("changes");
    s = tap(s, "Needs changes");
    expect(s.read!.parts.find((p) => p.id === "boots")!.attrs.owned).toBe("needs-changes");
    expect(s.stage).toBe("plan");
    expect(last(s).widget?.kind).toBe("plan");
  });

  it("goes straight to the plan when nothing is owned", () => {
    let s = settle(answered(run([photo, { type: "readDone", read: fresh() }])));
    s = reduce(s, { type: "ownedDone" });
    expect(s.stage).toBe("plan");
  });

  it("re-plans after a typed change, a part change and a budget nudge", () => {
    let s = reduce(settle(answered(run([photo, { type: "readDone", read: fresh() }]))), { type: "ownedDone" });
    const plans = () => s.log.filter((m) => m.widget?.kind === "plan").length;
    s = reduce(s, { type: "say", text: "I'd rather make the hat", actions: hear("I'd rather make the hat", s).actions });
    expect(s.read!.parts.find((p) => p.id === "hat")!.attrs.want).toBe("build");
    expect(plans()).toBe(2);
    s = reduce(s, { type: "changePart" });
    expect(s.stage).toBe("pickPart");
    s = reduce(s, { type: "pickPart", partId: "cape" });
    s = tap(s, "Buy it");
    expect(s.read!.parts.find((p) => p.id === "cape")!.attrs.want).toBe("buy");
    expect(plans()).toBe(3);
    s = reduce(s, { type: "replan", label: "Cheaper", cents: 5000 });
    expect(s.answers.budget).toBe(5000);
    expect(plans()).toBe(4);
    s = reduce(s, { type: "shop" });
    expect(s.stage).toBe("shop");
    expect(last(s).widget?.kind).toBe("shop");
  });

  it("answers what it cannot do and carries on", () => {
    let s = run([photo]);
    s = reduce(s, { type: "say", text: "tell me a joke", actions: [] });
    expect(last(s).text).toBe(line.unknown);
    expect(s.stage).toBe("date");
  });

  it("takes answers out of order and only asks what is still missing", () => {
    let s = run([photo]);
    s = reduce(s, { type: "say", text: "$80 and 3 hours a night", actions: hear("$80 and 3 hours a night", s).actions });
    expect(s.answers).toMatchObject({ budget: 8000, hoursPerDay: 3 });
    expect(last(s).text).toBe(line.noted);
    s = tap(s, "This weekend");
    expect(s.stage).toBe("country");
    s = reduce(s, { type: "say", text: "I live in the UK", actions: hear("I live in the UK", s).actions });
    expect(s.answers.country).toBe("GB");
    expect(s.stage).toBe("waiting");
  });

  it("offers a new picture when the reading fails, keeping the answers", () => {
    let s = tap(run([photo]), "In a month");
    s = reduce(s, { type: "readFailed", error: "the reader answered 500" });
    expect(s.stage).toBe("photo");
    expect(last(s).widget?.kind).toBe("start");
    expect(s.answers.eventDate).toBeDefined();
  });
});

describe("hunting the shops", () => {
  const match = (title: string, amount: number) => ({ title, store: "Shop", url: `https://shop.example/${amount}`, imageUrl: null, amount, currency: "USD", capturedAt: "2026-11-27T10:00:00Z", score: 0.8, why: null });
  const toOwned = () => settle(answered(run([photo, { type: "readDone", read: fresh() }])));

  it("asks for a country, offering the browser's first", () => {
    let s = tap(tap(tap(run([photo], initial(TODAY, "NZ")), "In 2 weeks"), "$100"), "2 hrs");
    const w = [...s.log].reverse().find((m) => m.widget)!.widget!;
    expect(w.kind === "choices" && w.choices[0]!.label).toBe("New Zealand");
    s = tap(s, "New Zealand");
    expect(s.answers.country).toBe("NZ");
  });

  it("waits for searches still running before the first plan, then prices with what came back", () => {
    let s = reduce(toOwned(), { type: "huntStart", partIds: ["hat", "boots"] });
    s = reduce(s, { type: "found", partId: "hat", found: [match("Felt hat", 1999)] });
    s = reduce(s, { type: "ownedDone" });
    expect(s.stage).toBe("hunting");
    expect(last(s).widget?.kind).toBe("hunt");
    s = reduce(s, { type: "found", partId: "boots", found: [] });
    expect(s.stage).toBe("plan");
    const w = last(s).widget;
    expect(w?.kind === "plan" && w.read.parts.find((p) => p.id === "hat")!.attrs.found![0]!.amount).toBe(1999);
  });

  it("goes straight to the plan when every search is back", () => {
    let s = reduce(toOwned(), { type: "huntStart", partIds: ["hat"] });
    s = reduce(s, { type: "found", partId: "hat", found: [] });
    expect(reduce(s, { type: "ownedDone" }).stage).toBe("plan");
  });

  it("picking another match puts it first and re-plans", () => {
    let s = reduce(toOwned(), { type: "found", partId: "hat", found: [match("A", 3000), match("B", 2000)] });
    s = reduce(s, { type: "ownedDone" });
    s = reduce(s, { type: "chooseMatch", partId: "hat", index: 1 });
    expect(s.read!.parts.find((p) => p.id === "hat")!.attrs.found!.map((f) => f.title)).toEqual(["B", "A"]);
    expect(s.read!.parts.find((p) => p.id === "hat")!.attrs.want).toBe("buy");
    expect(last(s).widget?.kind).toBe("plan");
  });
});

describe("hearing typed messages", () => {
  const today = "2026-11-26";
  it("dates", () => {
    expect(hearDate("event on 31 Oct", today)).toBe("2027-10-31");
    expect(hearDate("December 5th", today)).toBe("2026-12-05");
    expect(hearDate("in 3 weeks", today)).toBe("2026-12-17");
    expect(hearDate("tomorrow", today)).toBe("2026-11-27");
    expect(hearDate("this weekend", today)).toBe(nextSaturday(today));
    expect(hearDate("I have boots", today)).toBeNull();
  });
  it("budgets", () => {
    expect(hearBudget("$80", false)).toBe(8000);
    expect(hearBudget("about 120 dollars", false)).toBe(12000);
    expect(hearBudget("budget is 60", false)).toBe(6000);
    expect(hearBudget("150", true)).toBe(15000);
    expect(hearBudget("150", false)).toBeNull();
    expect(hearBudget("no limit", true)).toBe(OPEN);
  });
  it("countries", () => {
    expect(hearCountry("I'm in the UK", false)).toBe("GB");
    expect(hearCountry("United States", false)).toBe("US");
    expect(hearCountry("ie", true)).toBe("IE");
    expect(hearCountry("ie", false)).toBeNull();
    expect(hearCountry("I have boots", false)).toBeNull();
  });
  it("hours", () => {
    expect(hearHours("2 hours a night", false)).toBe(2);
    expect(hearHours("an hour", false)).toBe(1);
    expect(hearHours("3", true)).toBe(3);
  });
  it("parts by their words", () => {
    const parts = [
      { id: "hat", label: "Pointed hat" },
      { id: "boots", label: "Buckled boots" },
    ];
    expect(hearParts("I have black boots", parts)).toEqual(["boots"]);
    expect(hearParts("the hats", parts)).toEqual(["hat"]);
    expect(hearParts("a dragon", parts)).toEqual([]);
  });
  it("owning, removing and wanting", () => {
    let s = reduce(settle(answered(run([photo, { type: "readDone", read: fresh() }]))), { type: "ownedDone" });
    expect(hear("I already have boots", s).actions).toEqual([{ type: "own", partId: "boots", owned: "as-is" }]);
    expect(hear("I don't have the boots", s).actions).toEqual([{ type: "own", partId: "boots", owned: "no" }]);
    expect(hear("remove the broom", s).actions).toEqual([{ type: "remove", partId: "broom" }]);
    expect(hear("make it cheaper", s).command).toBe("cheaper");
    expect(hear("shopping list please", s).command).toBe("shop");
    s = { ...s, stage: "unsure", queue: ["hat"] };
    expect(hear("yes", s).actions).toEqual([{ type: "confirm", partId: "hat" }]);
  });
});
