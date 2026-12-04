import { describe, expect, it } from "vitest";
import example from "../../packs/example";
import { definePack } from "../pack";
import { allLaws } from "./laws";

// a law that throws (e.g. a PackError from the engine) counts as red
const safe = (f: () => string[]): string[] => {
  try {
    return f();
  } catch (e) {
    return [`threw ${(e as Error).message}`];
  }
};
const violations = (pack: typeof example) => allLaws.flatMap((l) => safe(() => l.check(pack)).map((v) => `${l.id}: ${v}`));

describe("laws catch a broken pack", () => {
  it("is green for the example pack and red when a pack ignores the user's skill", () => {
    expect(violations(example)).toEqual([]);
    const broken = definePack({ ...example, judge: (options) => ({ kept: options.filter((o) => o.cost !== null), excluded: [] }) });
    expect(violations(broken).some((v) => v.startsWith("rule-d-and-e-skill"))).toBe(true);
  });

  it("is red when a pack's options hide the cheapest option from the judge", () => {
    const broken = definePack({ ...example, judge: (options) => ({ kept: options.filter((o) => o.cost !== null).slice(-1), excluded: [] }) });
    expect(violations(broken).length).toBeGreaterThan(0);
  });

  it("manual-laws-red-on-a-broken-instruct-hook: an empty hook text is red, a real one is green", () => {
    const broken = definePack({ ...example, instruct: () => ({ text: "" }) });
    const red = violations(broken);
    expect(red.some((v) => v.startsWith("manual-instruct-hook-has-text"))).toBe(true);
    expect(red.some((v) => v.startsWith("manual-every-part-once") && v.includes("pack.instruct"))).toBe(true);
    const fixed = definePack({ ...example, instruct: (part) => ({ text: `Fit the ${part.label}.` }) });
    expect(violations(fixed)).toEqual([]);
  });
});
