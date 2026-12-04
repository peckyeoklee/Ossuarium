import { describe, expect, it } from "vitest";
import type { OptionCtx } from "../../core/pack";
import type { Part, Price } from "../../core/types";
import pack, { prices } from "./index";
import { options } from "./options";
import { hintOf } from "./reading";
import { planSample } from "./testing";

const part = (category: string, hint?: string): Part => ({ id: `${category}-1`, category, label: category, confidence: 1, parent: null, copies: 1, needsConfirm: false, ...(hint ? { hint } : {}) }) as Part;
const ctx = (price: (k: string) => Price | null): OptionCtx => ({ price, settings: { skill: 5, heightMm: 100 }, parent: null, children: [], solid: null });

describe("papercraft pack contract", () => {
  it("has five age bands as its skill scale", () => {
    expect([1, 2, 3, 4, 5].map((s) => pack.skillScale[s as 1].label)).toEqual(["Ages 5–6", "Ages 7–8", "Ages 9–10", "Ages 11+", "Adult helper"]);
  });

  it("offers each part one card recipe that matches the drawn shape, at that fold's age band", () => {
    const make = (category: string, hint: string) => options(part(category, hint), ctx(() => null))[0]!;
    expect(make("body", "blocky")).toMatchObject({ id: "fold-box", kind: "recipe", skill: 1, materials: ["card"] });
    expect(make("body", "round")).toMatchObject({ id: "fold-hexprism", skill: 3 });
    expect(make("horn", "pointy")).toMatchObject({ id: "fold-pyramid", skill: 2 });
    expect(make("eye", "round")).toMatchObject({ id: "flat", skill: 1 });
    expect(make("tail", "thin")).toMatchObject({ id: "flat", skill: 1 });
  });

  it("reads a part with no hint (typed in by hand) as blocky", () => {
    expect(hintOf(part("arm"))).toBe("blocky");
  });

  it("prices a craft supply only from ctx.price, with its evidence, and says no price found otherwise", () => {
    const [, seeded] = options(part("eye", "round"), ctx((k) => prices[k] ?? null));
    expect(seeded).toMatchObject({ kind: "purchase", cost: 249, price: { kind: "seeded", source: "Ossuarium seeded demo catalogue" } });
    expect(seeded!.price!.url).toMatch(/^https:\/\//);
    expect(seeded!.price!.capturedAt).toBe("2026-12-03");
    const [, none] = options(part("horn", "pointy"), ctx((k) => prices[k] ?? null));
    expect(none).toMatchObject({ kind: "purchase", cost: null });
    expect(none!.price).toBeUndefined();
  });

  it("never calls a price for anything but card and the supplies it names", () => {
    const asked = new Set<string>();
    for (const c of Object.keys(pack.categories)) options(part(c), ctx((k) => (asked.add(k), null)));
    expect([...asked].sort()).toEqual(["craft-feathers", "foam-ball", "foam-cones", "googly-eyes", "kraft-box", "pipe-cleaners"]);
  });

  it("every seeded price is labelled seeded, never live", () => {
    for (const p of Object.values(prices)) expect(p.kind).toBe("seeded");
  });

  it("verdict counts parts to make and supplies to buy, and shows unpriced as no price found", () => {
    const { plan } = planSample("one-eyed-blob", { skill: 1 });
    expect(plan.verdict).toMatch(/^Paper monster: \$\d+\.\d\d/);
    expect(plan.verdict).toContain("no price found");
    expect(plan.verdict).toMatch(/craft suppl/);
  });

  it("has a sample with a part the reader is unsure of, and the rest sure", () => {
    const confs = pack.samples.flatMap((s) => s.reading.map((p) => p.confidence));
    expect(confs.some((c) => c < 0.6)).toBe(true);
    expect(confs.some((c) => c >= 0.6)).toBe(true);
  });
});
