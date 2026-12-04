import { describe, expect, it } from "vitest";
import { choicesOf, initial, reduce, unsure, type Event, type State } from "./flow";
import { say } from "./lines";
import { canGet, present, solve, summarise } from "./manual";
import { readSample, tidy } from "./reading";
import { samplePhotos } from "./samples";

const read = async (id: string) => tidy(await readSample(samplePhotos.find((s) => s.id === id)!));
const run = (events: Event[], s: State = initial()) => events.reduce(reduce, s);
const manualOf = (s: State) => {
  const { plan, parts } = solve(s.reading!, choicesOf(s));
  return { plan, parts, manual: present(plan.manual, parts, s.title) };
};

describe("Closet Necromancer flow", () => {
  it("every sample reaches a manual: pick, check the parts, skill and budget, manual", async () => {
    for (const photo of samplePhotos) {
      const reading = await read(photo.id);
      const s = run([{ type: "sample", id: photo.id, title: "T", reading }, { type: "go", stage: "choose" }, { type: "skill", skill: 3 }, { type: "budget", cents: 10000 }, { type: "go", stage: "manual" }]);
      expect(s.stage).toBe("manual");
      const { manual } = manualOf(s);
      expect(manual.steps.length).toBeGreaterThan(3);
      expect(manual.inTheBox.length).toBe(manual.steps.reduce((n, st) => n + st.partIds.length, 0));
    }
  });

  it("an unsure part (below 0.6) stays out of the manual until kept; exactly 0.6 passes", async () => {
    const reading = await read("witch-stairs");
    expect(reading.parts.find((p) => p.id === "leggings")!.confidence).toBe(0.6);
    expect(unsure(reading).map((p) => p.id)).toEqual(["bracelet"]);
    let s = run([{ type: "sample", id: "witch-stairs", title: "T", reading }]);
    const ids = (st: State) => manualOf(st).manual.inTheBox.map((l) => l.partId);
    expect(ids(s)).not.toContain("bracelet");
    expect(ids(s)).toContain("leggings");
    s = reduce(s, { type: "keep", partId: "bracelet", keep: true });
    expect(ids(s)).toContain("bracelet");
  });

  it("an unsure hat brings its brim: keeping the hat keeps the brim", async () => {
    const reading = await read("witch-stairs");
    const hatless = { ...reading, parts: reading.parts.map((p) => (p.id === "witch-hat" || p.id === "witch-hat-brim" ? { ...p, confidence: 0.3, needsConfirm: true } : p)) };
    let s = run([{ type: "sample", id: "x", title: "T", reading: hatless }]);
    expect(unsure(hatless).map((p) => p.id)).toEqual(["witch-hat", "bracelet"]);
    expect(manualOf(s).manual.inTheBox.map((l) => l.partId)).not.toContain("witch-hat-brim");
    s = reduce(s, { type: "keep", partId: "witch-hat", keep: true });
    expect(manualOf(s).manual.inTheBox.map((l) => l.partId)).toEqual(expect.arrayContaining(["witch-hat", "witch-hat-brim"]));
  });

  it("change a part: own it, buy it or make it updates the manual and the total", async () => {
    const reading = await read("witch-stairs");
    const base = run([{ type: "sample", id: "witch-stairs", title: "T", reading }, { type: "skill", skill: 3 }]);
    const how = (s: State, id: string) => manualOf(s).manual.inTheBox.find((l) => l.partId === id)!.how;
    expect(how(base, "dress")).toBe("make");
    const bought = reduce(base, { type: "want", partId: "dress", want: "buy" });
    expect(how(bought, "dress")).toBe("buy");
    const owned = reduce(base, { type: "want", partId: "dress", want: "own" });
    expect(how(owned, "dress")).toBe("own");
    expect(manualOf(owned).plan.totalCents).toBeLessThan(manualOf(base).plan.totalCents);
    expect(manualOf(owned).manual.steps[0]!.text).toMatch(/^Use your own/);
  });

  it("making the hat makes its brim too, and the manual glues the crown to the brim", async () => {
    const reading = await read("witch-stairs");
    const s = run([{ type: "sample", id: "witch-stairs", title: "T", reading }, { type: "skill", skill: 3 }, { type: "want", partId: "witch-hat", want: "make" }]);
    const { manual } = manualOf(s);
    expect(manual.inTheBox.find((l) => l.partId === "witch-hat-brim")!.how).toBe("make");
    expect(manual.steps.map((st) => st.title)).toContain("Hot-glue the crown to the brim");
  });

  it("says why a way is not open: skill, or no price found", async () => {
    const { parts } = solve(await read("witch-stairs"), { skill: 1, confirmed: [], want: {} });
    expect(canGet(parts, "cape", "make", 1)).toEqual({ ok: false, why: "Needs skill 2: scissors, glue, dye" });
    expect(canGet(parts, "cape", "buy", 1)).toEqual({ ok: true });
    expect(canGet(parts, "cape", "own", 1)).toEqual({ ok: true });
  });

  it("the manual shows plain words, not the pack's tier ids, and never estimates a price", async () => {
    for (const photo of samplePhotos) {
      const s = run([{ type: "sample", id: photo.id, title: "T", reading: await read(photo.id) }, { type: "skill", skill: 3 }]);
      const { manual } = manualOf(s);
      for (const l of manual.inTheBox) {
        expect(l.note ?? "").not.toMatch(/^(buy|modify|build|own)$/);
        expect(l.label.charAt(0)).toBe(l.label.charAt(0).toUpperCase());
        if (l.how === "missing") expect(l.cents).toBeNull();
      }
      for (const m of manual.materials) {
        expect(m.label).not.toMatch(/\(buy\)/);
        expect(m.price.source).not.toBe("");
        expect(m.price.capturedAt).toMatch(/^\d{4}-\d{2}-\d{2}/);
      }
    }
  });

  it("the Necromancer has no time words and no engine words", async () => {
    const { plan } = solve(await read("vampire-street"), { skill: 3, budget: 5000, confirmed: [], want: {} });
    const lines = [say.pick, say.reading, say.confirm(6, 1), say.confirm(6, 0), say.choose, say.noReader, say.needKey, say.keyRefused, say.readFailed, say.manual(summarise(plan, 5000)), say.manual(summarise(plan, undefined))];
    for (const l of lines) {
      expect(l).not.toMatch(/\b(hours?|minutes?|deadline|tonight|days?|replayed|seeded|pack|engine)\b/i);
    }
    expect(say.manual(summarise(plan, 5000))).toMatch(/over budget/);
  });

  it("an upload that cannot be read returns to the picture with a friendly notice", () => {
    const s = run([{ type: "upload", preview: "blob:x" }, { type: "uploadFailed", notice: say.noReader }]);
    expect(s).toMatchObject({ stage: "pick", notice: say.noReader, reading: null });
  });
});
