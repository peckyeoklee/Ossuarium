import { describe, expect, it, vi } from "vitest";
import { createSession } from "./engine";
import { runPipeline } from "./index";
import example, { exampleReader, prices } from "../packs/example";
import { buy, mini, part } from "./conformance/__fixtures__/mini-pack";

const price = (k: string) => prices[k] ?? null;
const settings = { skill: 3 as const, heightMm: 300 };

describe("engine", () => {
  it("enumerate-calls-options", () => {
    const options = vi.fn((..._args: unknown[]) => [buy("x", 100)]);
    const pack = mini({ a: [buy("x", 100)] }, { options });
    options.mockClear();
    const s = createSession({ pack, settings });
    s.setParts([part("a"), part("b", "a")]);
    s.plan();
    expect(options).toHaveBeenCalledTimes(2);
    expect(options.mock.calls[0]![1]).toHaveProperty("price");
  });

  it("default-judge-hides-and-excludes", () => {
    const s = createSession({ pack: mini({ a: [buy("hard", 100, 5), buy("none", null), buy("ok", 300)] }), settings: { skill: 2, heightMm: 100 } });
    s.setParts([part("a")]);
    const r = s.plan().parts[0]!;
    expect(r.status === "chosen" && r.excluded.map((e) => e.reason).sort()).toEqual(["needs skill 5", "no price found"]);
  });

  it("confirm-edits-replan", async () => {
    const s = createSession({ pack: example, settings, price, reader: exampleReader });
    await s.read("birdhouse-full");
    s.plan();
    const first = s.stats.enumerateCalls;
    expect(first).toBe(5); // the hook (0.4) is held back
    s.plan();
    expect(s.stats.enumerateCalls).toBe(first); // nothing changed, nothing re-run
    s.confirmPart("hook");
    s.plan();
    expect(s.stats.enumerateCalls).toBe(first + 1);
    s.renamePart("perch", "Bird perch");
    s.plan();
    expect(s.stats.enumerateCalls).toBe(first + 2);
    s.removePart("hook");
    s.addPart({ category: "hook", label: "New hook", parent: "roof" });
    const plan = s.plan();
    expect(plan.parts.at(-1)!.partId).toBe("added-1");
  });

  it("verdict-called-on-plan", async () => {
    const { plan } = await runPipeline({ pack: example, picture: "birdhouse-plain", settings, price });
    expect(plan.readerLabel).toBe("replayed");
    expect(plan.verdict).toMatch(/^Birdhouse: \$/);
    expect(plan.totalCents).toBeGreaterThan(0);
    const empty = createSession({ pack: example, settings });
    expect(empty.plan().verdict).toMatch(/nothing/i);
  });

  it("session-rejects-a-bad-tree-naming-the-part", async () => {
    const s = createSession({ pack: example, settings, price, reader: exampleReader });
    await s.read("birdhouse-plain");
    s.addPart({ category: "post", label: "second root", parent: null, id: "extra" });
    expect(() => s.plan()).toThrow(/part "extra"/);
  });
});
