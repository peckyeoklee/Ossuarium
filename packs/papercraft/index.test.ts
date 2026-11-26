import { describe, expect, it } from "vitest";
import { toParts } from "../../core/vision";
import pack from "./index";
import { planFixture } from "./scripts/plan";

describe("papercraft pack", () => {
  it("is a sheets-layout pack with fold, flat and skip tiers and five age bands", () => {
    expect(pack.id).toBe("papercraft");
    expect(pack.theme.layout).toBe("sheets");
    expect(Object.keys(pack.tiers)).toEqual(["fold", "flat", "skip"]);
    expect(pack.difficulty.map((l) => l.label)).toEqual(["Ages 5–6", "Ages 7–8", "Ages 9–10", "Ages 11+", "Adult helper"]);
    expect(pack.taxonomy[0]!.id).toBe("body");
    expect(pack.taxonomy.find((c) => c.id === "body")!.tiers).not.toContain("skip");
  });

  it("shows the privacy line on the draw screen", () => {
    expect(pack.theme.copy.privacy).toBe("Drawings only. This page never uses the camera, and your drawing stays on this device.");
  });
});

describe.each(pack.fixtures.map((f) => [f.id, f] as const))("seeded monster %s", (_, fixture) => {
  it("is seeded, is drawn from the front, has a body, and needs no part confirmed", () => {
    expect(fixture.seeded).toBe(true);
    expect(fixture.skill).toBe(fixture.settings.ageBand);
    expect(fixture.frame.view).toEqual({ value: "front", told: "stated", confidence: 1 });
    expect(fixture.parts.some((p) => p.category === "body")).toBe(true);
    expect(toParts(fixture.parts).filter((p) => p.needsConfirmation)).toEqual([]);
  });

  it("gives every part 2 to 4 options in its category's tiers", async () => {
    const parts = toParts(fixture.parts);
    for (const p of parts) {
      const ctx = { frame: fixture.frame, parent: null, children: [], parts };
      const { options, excluded } = await pack.judge(p, fixture.settings, ctx);
      const all = [...options, ...excluded.map((e) => e.option)];
      const tiers = pack.taxonomy.find((c) => c.id === p.category)!.tiers;
      expect(all.length).toBeGreaterThanOrEqual(2);
      expect(all.length).toBeLessThanOrEqual(4);
      expect(all.every((o) => tiers.includes(o.tier))).toBe(true);
    }
  });

  it("plans to 'Glues together' at its stated settings", async () => {
    const plan = await planFixture(fixture);
    expect(plan).not.toBeNull();
    const v = pack.verdict(plan!, fixture.settings);
    expect(v.ok).toBe(true);
    expect(v.headline).toMatch(/^Glues together · needs \d+ sheets? of A4 · about \d+ min$/);
  });

  it("has no plan at 25% of its stated minutes", async () => {
    expect(await planFixture(fixture, Math.floor(fixture.minutes / 4))).toBeNull();
  });
});
