import { describe, expect, it } from "vitest";
import type { DissectedPart, Dissection } from "../../core/types";
import { cases } from "./cases";
import { headline, labelSim, match, scoreCase, total } from "./score";
import type { Case } from "./types";

const claim = <V>(value: V, confidence = 0.9) => ({ value, told: "seen" as const, confidence });
const got = (id: string, category: string, label: string, parent: string | null, side: string, confidence = 0.9): DissectedPart<unknown> => ({
  id, category, label, confidence, attrs: {},
  place: { region: { x: 0, y: 0, w: 1, h: 1, turn: 0 }, parent: claim(parent), side: claim(side), layer: 0, copies: claim({ n: 1, mirror: false }), twin: null },
});

/** A perfect reading of a case, built from its own answer key. */
const perfect = (c: Case): Dissection<unknown> => ({
  frame: { view: claim(c.view) },
  parts: c.parts.filter((e) => !e.optional).map((e) => got(e.key, e.category, e.label, e.parent, e.side)),
});

describe("costume eval scoring", () => {
  it("treats synonyms as the same word", () => {
    expect(labelSim("Black trainers", "black sneakers")).toBe(1);
    expect(labelSim("Red-lined black cloak", "hooded cape")).toBeGreaterThan(0);
  });

  it("every answer key forms one tree with known parents", () => {
    for (const c of cases) {
      const keys = new Set(c.parts.map((p) => p.key));
      expect(keys.size, c.id).toBe(c.parts.length);
      expect(c.parts.filter((p) => p.parent === null), c.id).toHaveLength(1);
      for (const p of c.parts) for (const parent of [p.parent, ...(p.parentAlt ?? [])]) if (parent !== null) expect(keys.has(parent), `${c.id}/${p.key}`).toBe(true);
    }
  });

  it("scores a perfect reading of every case at 100%", () => {
    const scores = cases.map((c) => scoreCase(c, perfect(c)));
    for (const s of scores) expect(s.problems, s.id).toEqual([]);
    expect(headline(total(scores))).toBe(1);
  });

  it("counts a missed part, an extra part and a wrong parent", () => {
    const c = cases.find((x) => x.id === "pirate-classroom")!;
    const d = perfect(c);
    d.parts = d.parts.filter((p) => p.id !== "boots");
    d.parts.push(got("chalk", "prop", "Whiteboard marker", "shirt", "right", 0.3));
    d.parts.find((p) => p.id === "hat")!.place.parent = claim("trousers");
    const s = scoreCase(c, d);
    expect(s.recall).toEqual({ ok: 5, of: 6 });
    expect(s.precision.ok).toBe(s.precision.of - 1);
    expect(s.parent.ok).toBe(s.parent.of - 1);
    expect(s.unsureOnMistakes).toEqual({ ok: 1, of: 1 });
  });

  it("matches by category and label, not by id", () => {
    const c = cases.find((x) => x.id === "witch-pink-skirt")!;
    const pairs = match(c.parts, [got("a", "outer", "long hooded cloak", null, "back"), got("b", "bottom", "tattered skirt", "a", "bottom")]);
    expect(pairs.map((p) => [p.e.key, p.g.id])).toEqual(expect.arrayContaining([["cape", "a"], ["skirt", "b"]]));
  });
});
