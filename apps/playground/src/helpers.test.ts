import { describe, expect, it } from "vitest";
import { createSession, confirm, formatDollars } from "../../../core/index";
import pack, { prices } from "../../../packs/example";
import { addPart, parseBudget, removePart, renamePart, toggle, viewRects } from "./helpers";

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
});
