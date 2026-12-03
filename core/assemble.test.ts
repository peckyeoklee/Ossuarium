import { describe, expect, it } from "vitest";
import { createSession } from "./engine";
import { buy, make, mini, part, woodPrice } from "./conformance/__fixtures__/mini-pack";

const plan = (links = undefined as undefined | ((l: { label: string }) => { label: string; url: string }[])) => {
  const s = createSession({ pack: mini({ a: [buy("x", 250)], b: [make("m")] }, links ? { links } : {}), settings: { skill: 3, heightMm: 100 }, price: (k) => (k === "wood" ? woodPrice : null) });
  s.setParts([part("a", null, 1, 2), part("b", "a")]);
  s.confirmPart("a");
  return s.plan();
};

describe("assemble", () => {
  it("assemble-has-list-totals-links", () => {
    const p = plan();
    expect(p.shopping.map((l) => [l.key, l.qty, l.cents])).toEqual([["a:x", 2, 500], ["material:wood", 1, 1000]]);
    expect(p.totalCents).toBe(1500);
    expect(p.links.length).toBe(2);
    expect(typeof p.sharedSavings).toBe("number");
  });

  it("default-links-are-search-only", () => {
    for (const l of plan().links) {
      expect(l.label).toMatch(/^search on /);
      expect(l.url).toMatch(/^https:\/\/duckduckgo\.com\/\?q=/);
      expect(Object.keys(l)).toEqual(["label", "url"]);
    }
    expect(plan((l) => [{ label: "mine", url: `https://x.test/${l.label}` }]).links[0]!.label).toBe("mine");
  });
});
