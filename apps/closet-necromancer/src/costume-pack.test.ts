import { describe, expect, it } from "vitest";
import { createSession } from "../../../core/index";
import type { Price, Settings } from "../../../core/index";
import pack, { describeOption, lanternWitch, listingKey, LISTING_OPTION, materials, prices, readyMade, waysFor, withBrims } from "../../../packs/costume";
import { shortName } from "../../../packs/costume/instruct";
import { generic, items } from "../../../packs/costume/ways";

const plan = (settings: Partial<Settings> = {}, price: (k: string) => Price | null = (k) => prices[k] ?? null, parts = lanternWitch) => {
  const s = createSession({ pack, settings: { skill: 3, heightMm: 1700, ...settings }, price });
  s.setParts(parts);
  parts.forEach((p) => s.confirmPart(p.id));
  return s.plan();
};
const chosen = (p: ReturnType<typeof plan>, id: string) => {
  const r = p.parts.find((x) => x.partId === id)!;
  if (r.status !== "chosen") throw new Error(`${id} is ${r.status}`);
  return r.option;
};

describe("costume pack", () => {
  it("has ten categories (nine read, plus the brim the pack adds), each allowing buy and recipe kinds", () => {
    expect(Object.keys(pack.categories).sort()).toEqual(["accessory", "bottom", "brim", "footwear", "hair", "headwear", "makeup", "outer", "prop", "top"]);
    for (const c of Object.values(pack.categories)) expect(c.kinds).toEqual(["purchase", "recipe"]);
  });

  it("every way names a ready-made item or materials the pack knows, in its own category", () => {
    for (const [key, item] of Object.entries(items)) for (const w of item.ways) expect(w.ready ? key && readyMade[w.ready] : w.materials?.every((m) => materials[m])).toBeTruthy();
    for (const [category, ways] of Object.entries(generic)) {
      expect(pack.categories[category]).toBeDefined();
      for (const w of ways) expect(w.ready ? readyMade[w.ready] : w.materials?.every((m) => materials[m])).toBeTruthy();
    }
  });

  it("every seeded price is labelled seeded, with source, URL and date", () => {
    for (const p of Object.values(prices)) {
      expect(p.kind).toBe("seeded");
      expect(p.source).not.toBe("");
      expect(p.url).toMatch(/^https:\/\//);
      expect(p.capturedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("a recipe with an unpriced material shows no price found and is not chosen", () => {
    const p = plan();
    const broom = p.parts.find((x) => x.partId === "broom")!;
    expect(broom.status).toBe("chosen");
    if (broom.status !== "chosen") return;
    expect(broom.option.tier).toBe("buy");
    expect(broom.excluded).toContainEqual(expect.objectContaining({ reason: "no price found", option: expect.objectContaining({ id: "build:raffia-broom" }) }));
  });

  it("skill decides the mix: skill 1 buys everything, skill 3 changes the cheaper parts", () => {
    expect(plan({ skill: 1 }).parts.every((r) => r.status === "chosen" && r.option.tier === "buy")).toBe(true);
    expect(chosen(plan({ skill: 3 }), "cape").id).toBe("modify:tea-dye");
    expect(plan({ skill: 3 }).totalCents).toBeLessThan(plan({ skill: 1 }).totalCents);
  });

  it("maxMakes caps the recipes; the rest are bought", () => {
    const recipes = (p: ReturnType<typeof plan>) => p.parts.filter((r) => r.status === "chosen" && r.option.kind === "recipe").length;
    expect(recipes(plan())).toBeGreaterThan(1);
    expect(recipes(plan({ maxMakes: 1 }))).toBe(1);
    expect(recipes(plan({ maxMakes: 0 }))).toBe(0);
  });

  it("recipe quantities come from the part's size: a taller wearer needs more cape fabric", () => {
    const qty = (heightMm: number) => chosen(plan({ skill: 4, heightMm }, (k) => (k === "ready-cape" || k === "cotton-sheet" ? null : (prices[k] ?? null))), "cape").materials!.find((m) => m.material === "cape-fabric")!.qty;
    expect(qty(1900)).toBeGreaterThan(qty(1400));
  });

  it("materials shared by two parts are bought once (sharedSavings)", () => {
    // No ready-made hat, so the hat is crooked from a party hat; the boots get felt covers. Felt, glue and buckles are shared.
    const p = plan({}, (k) => (k === "ready-pointed-hat" ? null : (prices[k] ?? null)));
    expect(chosen(p, "hat").id).toBe("modify:crook");
    expect(chosen(p, "boots").id).toBe("modify:boot-covers");
    expect(p.sharedSavings).toBeGreaterThan(0);
    expect(p.shopping.filter((l) => l.key === "material:felt-sheet")).toHaveLength(1);
  });

  it("a live listing for a part is offered as a priced option and wins when cheaper; other currencies are ignored", () => {
    const listing = (currency: string): Price => ({ cents: 999, currency, source: "Example Shop", url: "https://shop.example/cape", capturedAt: "2026-12-03T10:00:00Z", kind: "live" });
    const withListing = (currency: string) => (k: string) => (k === listingKey("cape") ? listing(currency) : (prices[k] ?? null));
    const p = plan({ skill: 1 }, withListing("USD"));
    expect(chosen(p, "cape").id).toBe(LISTING_OPTION);
    expect(chosen(p, "cape").price?.kind).toBe("live");
    expect(chosen(plan({ skill: 1 }, withListing("EUR")), "cape").id).not.toBe(LISTING_OPTION);
  });

  it("a declared own part costs nothing", () => {
    expect(chosen(plan({ own: ["boots"] }), "boots")).toMatchObject({ tier: "own", cost: 0 });
  });

  it("names options in plain words with the part's label", () => {
    const part = { category: "accessory", label: "Bead bracelet" };
    expect(waysFor(part).map((w) => w.tier)).toEqual(["buy", "build"]);
    expect(describeOption(part, "build:make").label).toBe("Make it from scratch");
    expect(describeOption({ category: "headwear", label: "Black pointed witch hat" }, "build:foam-hat").label).toBe("Build a foam hat");
  });

  it("the verdict says nothing found for an empty reading, and counts the mix otherwise", () => {
    expect(plan({}, undefined, [])).toMatchObject({ totalCents: 0 });
    expect(plan({}, undefined, []).verdict).toMatch(/nothing/i);
    expect(plan({ skill: 1 }).verdict).toMatch(/^Costume for \$\d+\.\d{2}; buy 9$/);
  });

  it("a brimmed hat becomes a brim with the crown on it; hoods and readings that already hold a brim are left alone", () => {
    const parts = withBrims(lanternWitch);
    expect(parts.find((p) => p.id === "hat-brim")).toMatchObject({ category: "brim", parent: "wig", confidence: 0.95 });
    expect(parts.find((p) => p.id === "hat")!.parent).toBe("hat-brim");
    expect(withBrims(parts)).toEqual(parts);
    const hood = [{ ...lanternWitch[0]! }, { ...lanternWitch[2]!, label: "Black hood", parent: "blouse" }];
    expect(withBrims(hood)).toHaveLength(2);
  });

  it("a bought hat covers its brim: one purchase, the brim costs nothing on its own", () => {
    const p = plan({ skill: 1 }, undefined, withBrims(lanternWitch));
    const brim = p.parts.find((r) => r.partId === "hat-brim")!;
    expect(brim).toMatchObject({ status: "chosen", coveredBy: "hat" });
    expect(p.shopping.filter((l) => l.partIds.includes("hat-brim"))).toHaveLength(1);
    expect(p.verdict).toMatch(/buy 9$/);
    expect(p.manual.inTheBox.find((l) => l.partId === "hat-brim")).toMatchObject({ how: "buy", cents: 0 });
  });

  it("the diagram draws a cone crown on a cylinder brim, on top of the wig", () => {
    const p = plan({ skill: 1 }, undefined, withBrims(lanternWitch));
    if (p.model === "model unavailable") throw new Error("no model");
    const solid = (id: string) => p.model !== "model unavailable" && p.model.solids.find((s) => s.partId === id)!;
    const [brim, crown, wig] = [solid("hat-brim"), solid("hat"), solid("wig")];
    if (!brim || !crown || !wig) throw new Error("missing solid");
    expect([brim.kind, crown.kind, wig.kind]).toEqual(["cylinder", "cone", "sphere"]);
    expect(brim.size[0]).toBeGreaterThan(crown.size[0]);
    expect(brim.center[1] - brim.size[1] / 2).toBeCloseTo(wig.center[1] + wig.size[1] / 2, 6);
    expect(crown.center[1] - crown.size[1] / 2).toBeCloseTo(brim.center[1] + brim.size[1] / 2, 6);
  });

  it("instruct words each step as a costume action, with at most 2 tips and no time words", () => {
    const made = plan({ skill: 3 }, (k) => (k === "ready-pointed-hat" ? null : (prices[k] ?? null)), withBrims(lanternWitch)).manual.steps;
    const titles = made.map((s) => s.title);
    expect(titles).toContain("Start with the blouse");
    expect(titles).toContain("Pin the cape at both shoulders");
    expect(titles).toContain("Hot-glue the crown to the brim");
    for (const s of made) {
      expect(s.text.length).toBeGreaterThan(10);
      expect(s.tips.length).toBeLessThanOrEqual(2);
      expect(`${s.title} ${s.text} ${s.tips.join(" ")}`).not.toMatch(/\b(hours?|minutes?|seconds?|overnight|deadline|days?)\b/i);
    }
  });

  it("short names keep titles readable", () => {
    expect(shortName("magenta skirt with black tattered overlay")).toBe("skirt");
    expect(shortName("grey top hat")).toBe("top hat");
    expect(shortName("tall black witch hat with feather trim and web")).toBe("hat");
    expect(shortName("purple-framed glasses")).toBe("glasses");
  });
});
