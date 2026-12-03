import { describe, expect, it } from "vitest";
import example from "../../packs/example";
import { definePack } from "../pack";
import { allLaws } from "./laws";

const violations = (pack: typeof example) => allLaws.flatMap((l) => l.check(pack).map((v) => `${l.id}: ${v}`));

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
});
