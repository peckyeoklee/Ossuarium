import { describe, expect, it } from "vitest";
import { buildModel, checkTree, TreeError } from "./model";
import { createSession } from "./engine";
import { buy, make, mini, part, woodPrice } from "./conformance/__fixtures__/mini-pack";
import { measure } from "./pack";
import fc from "fast-check";

const priors = { thing: { w: 2, h: 1, d: 1 } };
const s = { heightMm: 100 };

describe("model", () => {
  it("tree-check-names-part", () => {
    expect(() => checkTree([part("a"), part("b")])).toThrow(/part "b".*second root/);
    expect(() => checkTree([part("a"), part("b", "zzz")])).toThrow(/part "b".*zzz/);
    expect(() => checkTree([part("r"), part("a", "b"), part("b", "a")])).toThrow(TreeError);
    expect(() => checkTree([part("a", "b"), part("b", "a")])).toThrow(/part "a"/);
    expect(() => checkTree([])).not.toThrow();
  });

  it("model-one-solid-per-copy", () => {
    const m = buildModel([part("a"), part("b", "a", 1, 3)], priors, s);
    expect(m.solids.filter((x) => x.partId === "b")).toHaveLength(3);
    expect(m.solids).toHaveLength(4);
  });

  it("model-uses-realise", () => {
    const m = buildModel([part("a")], priors, s, (_p, solid) => ({ ...solid, size: [1, 1, 1] }));
    expect(m.solids[0]!.size).toEqual([1, 1, 1]);
  });

  it("model-failure-still-prices", () => {
    const pack = mini({ a: [buy("x", 300)] }, { realise: () => { throw new Error("no"); } });
    const sess = createSession({ pack, settings: { skill: 1, heightMm: 100 } });
    sess.setParts([part("a")]);
    const plan = sess.plan();
    expect(plan.model).toBe("model unavailable");
    expect(plan.totalCents).toBe(300);
  });

  it("shape-null-has-no-solid", () => {
    const m = buildModel([part("a"), { ...part("glue", "a"), shape: null }, part("c", "glue")], priors, s);
    expect(m.solids.map((x) => x.partId)).toEqual(["a", "c"]);
  });

  it("recipe-quantity-from-solid", () => {
    const pack = mini({ a: [make("m")] });
    const sess = createSession({ pack, settings: { skill: 1, heightMm: 100 }, price: () => woodPrice });
    sess.setParts([part("a")]);
    const plan = sess.plan();
    const solid = (plan.model as ReturnType<typeof buildModel>).solids[0]!;
    const r = plan.parts[0]!;
    expect(r.status === "chosen" && r.option.materials?.[0]?.qty).toBeCloseTo(measure(solid, "volume"));
  });

  it("model-is-deterministic", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 8 }), fc.integer({ min: 1, max: 4 }), (n, copies) => {
        const parts = Array.from({ length: n }, (_, i) => part(`p${i}`, i === 0 ? null : `p${Math.floor((i - 1) / 2)}`, 1, copies));
        expect(buildModel(parts, priors, s)).toEqual(buildModel(parts, priors, s));
        const m = buildModel(parts, priors, s);
        expect(Math.max(...m.solids.map((x) => x.center[1] + x.size[1] / 2))).toBeCloseTo(100);
      }),
    );
  });
});
