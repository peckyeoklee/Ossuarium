import { describe, expect, it } from "vitest";
import { createSession } from "../../../core/index";
import type { Price, Settings } from "../../../core/index";
import pack, { describeOption, lanternWitch, listingKey, LISTING_OPTION, materials, prices, readyMade, waysFor } from "../../../packs/costume";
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
  it("has the nine categories, each allowing buy and recipe kinds", () => {
    expect(Object.keys(pack.categories).sort()).toEqual(["accessory", "bottom", "footwear", "hair", "headwear", "makeup", "outer", "prop", "top"]);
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
    expect(describeOption(part, "build:make").label).toBe("Make the bead bracelet");
    expect(describeOption({ category: "headwear", label: "Black pointed witch hat" }, "build:foam-hat").label).toBe("Build a foam hat");
  });

  it("the verdict says nothing found for an empty reading, and counts the mix otherwise", () => {
    expect(plan({}, undefined, [])).toMatchObject({ totalCents: 0 });
    expect(plan({}, undefined, []).verdict).toMatch(/nothing/i);
    expect(plan({ skill: 1 }).verdict).toMatch(/^Costume for \$\d+\.\d{2}; buy 9$/);
  });
});
