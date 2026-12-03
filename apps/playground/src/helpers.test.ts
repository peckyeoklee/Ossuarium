import { describe, expect, it } from "vitest";
import { createSession, confirm, formatDollars } from "../../../core/index";
import pack, { prices } from "../../../packs/example";
import { EXAMPLE_PARTS_JSON, dollarsToCents, draftToPart, emptyPriceDraft, parsePartsJson, parsePriceDraft, parsePrices, partToDraft, partsToJson, addPart, parseBudget, removePart, renamePart, toggle, viewRects } from "./helpers";

describe("helpers", () => {
  it("parses budget to cents", () => {
    expect(parseBudget("")).toEqual({ ok: true, cents: undefined });
    expect(parseBudget("0")).toEqual({ ok: true, cents: 0 });
    expect(parseBudget("12.5")).toEqual({ ok: true, cents: 1250 });
    expect(parseBudget("12.05")).toEqual({ ok: true, cents: 1205 });
    expect(parseBudget("-1").ok).toBe(false);
    expect(parseBudget("1.234").ok).toBe(false);
  });

  it("edits parts", () => {
    const parts = pack.samples[0]!.reading;
    const without = removePart(parts, "body");
    expect(without.find((p) => p.id === "roof")!.parent).toBe("base");
    expect(renamePart(parts, "perch", "X").find((p) => p.id === "perch")!.label).toBe("X");
    expect(addPart(parts, { category: "hook", label: "h", parent: "roof" }).at(-1)!.id).toBe("added-7");
    expect([...toggle(new Set(["a"]), "a")]).toEqual([]);
  });

  it("end to end: confirm and edit replan only what changed", async () => {
    const s = createSession({ pack, settings: { skill: 3, heightMm: 300 }, price: (k) => prices[k] ?? null });
    await s.read("birdhouse-full");
    const base = s.parts();
    s.setParts(confirm(base, []));
    const held = s.plan();
    expect(held.parts.find((r) => r.partId === "hook")!.status).toBe("needsConfirm");
    const calls = s.stats.enumerateCalls;
    s.setParts(confirm(base, ["hook"]));
    const after = s.plan();
    expect(after.parts.find((r) => r.partId === "hook")!.status).not.toBe("needsConfirm");
    expect(s.stats.enumerateCalls).toBe(calls + 1);
    expect(formatDollars(after.totalCents)).toMatch(/^\$\d+\.\d\d$/);
    const m = after.model;
    expect(m).not.toBe("model unavailable");
    if (m !== "model unavailable") expect(viewRects(m, "front").rects.length).toBe(m.solids.length);
  });

  const cats = Object.keys(pack.categories);

  it("dollars to cents", () => {
    expect(dollarsToCents("12.50")).toEqual({ ok: true, cents: 1250 });
    expect(dollarsToCents("0")).toEqual({ ok: true, cents: 0 });
    expect(dollarsToCents("").ok).toBe(false);
    expect(dollarsToCents("1,5").ok).toBe(false);
  });

  it("parses parts JSON and names the problem", () => {
    const ok = parsePartsJson(EXAMPLE_PARTS_JSON, cats);
    expect(ok.ok && ok.parts.map((p) => p.id)).toEqual(["base", "body"]);
    expect(ok.ok && ok.parts[1]!.needsConfirm).toBe(false); // exactly 0.6 passes
    expect(parsePartsJson("[{", cats).ok).toBe(false);
    expect(parsePartsJson("{}", cats)).toEqual({ ok: false, error: "Expected a list of parts: [ { ... }, ... ]" });
    const bad = parsePartsJson('[{"id":"a","category":"nope","label":"x","confidence":1,"parent":null}]', cats);
    expect(!bad.ok && bad.error).toContain('category "nope"');
    const low = parsePartsJson('[{"id":"a","category":"base","label":"x","confidence":0.59,"parent":null}]', cats);
    expect(low.ok && low.parts[0]!.needsConfirm).toBe(true);
    expect(low.ok && low.parts[0]!.copies).toBe(1);
  });

  it("round trips parts through JSON and drafts", () => {
    const parts = pack.samples[0]!.reading;
    const back = parsePartsJson(partsToJson(parts), cats);
    expect(back.ok && back.parts).toEqual(parts);
    expect(parts.map((p) => draftToPart(partToDraft(p)))).toEqual(parts);
  });

  it("a bad draft number reaches the engine, which names the part", () => {
    const s = createSession({ pack, settings: { skill: 3, heightMm: 300 } });
    const d = { ...partToDraft(pack.samples[0]!.reading[0]!), confidence: "1.5" };
    expect(() => s.setParts([draftToPart(d)])).toThrow(/part "base" confidence/);
    expect(() => s.setParts([draftToPart({ ...d, confidence: "1", copies: "" })])).toThrow(/copies/);
  });

  it("refuses a price without source or date, shows no price when blank", () => {
    const ok = { dollars: "3.49", currency: "usd", source: "Corner shop", url: "https://example.com/x", capturedAt: "2026-12-02" };
    const r = parsePriceDraft(ok);
    expect(r.ok && r.price).toEqual({ cents: 349, currency: "USD", source: "Corner shop", url: "https://example.com/x", capturedAt: "2026-12-02", kind: "seeded" });
    expect(parsePriceDraft({ ...ok, source: "" }).ok).toBe(false);
    expect(parsePriceDraft({ ...ok, capturedAt: "" }).ok).toBe(false);
    expect(parsePriceDraft({ ...ok, capturedAt: "2026-13-45" }).ok).toBe(false);
    expect(parsePriceDraft({ ...ok, url: "javascript:alert(1)" }).ok).toBe(false);
    expect(parsePriceDraft(emptyPriceDraft())).toEqual({ ok: true, price: null });
    const all = parsePrices({ a: ok, b: { ...ok, source: "" }, c: emptyPriceDraft() });
    expect(Object.keys(all.map)).toEqual(["a"]);
    expect(Object.keys(all.errors)).toEqual(["b"]);
  });
});
