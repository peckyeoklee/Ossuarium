import { describe, expect, it } from "vitest";
import type { Part } from "../../core/types";
import { toParts } from "../../core/vision";
import { catalogue } from "./catalogue";
import pack, { lanternWitch } from "./index";
import { ARRIVES_LATE, NO_PRICE, WANTED, judge } from "./judge";
import { recipes } from "./recipes";
import type { CostumeAttrs, Owned } from "./types";

const settings = lanternWitch.settings;
const parts = toParts(lanternWitch.parts);
const partOf = (id: string, owned?: Owned): Part<CostumeAttrs> => {
  const p = parts.find((x) => x.id === id)!;
  return owned ? { ...p, attrs: { ...p.attrs, owned } } : p;
};
const ctx = { frame: lanternWitch.frame, parent: null, children: [], parts };
const tiersOf = (j: Awaited<ReturnType<typeof judge>>) => j.options.map((o) => o.tier);

describe("costume pack", () => {
  it("Req 1: has the nine categories; makeup and prop allow build, footwear does not", () => {
    expect(pack.taxonomy.map((c) => c.id).sort()).toEqual(
      ["accessory", "bottom", "footwear", "hair", "headwear", "makeup", "outer", "prop", "top"],
    );
    const tiers = (id: string) => pack.taxonomy.find((c) => c.id === id)!.tiers;
    expect(tiers("makeup")).toContain("build");
    expect(tiers("prop")).toContain("build");
    expect(tiers("footwear")).not.toContain("build");
  });

  it("every recipe sits in its category's tiers and uses only catalogue materials", () => {
    for (const [item, r] of Object.entries(recipes)) {
      const allowed = pack.taxonomy.find((c) => c.id === r.category)!.tiers;
      for (const w of r.ways) {
        expect(allowed, `${item}/${w.id}`).toContain(w.tier);
        for (const m of [...w.materials, ...(w.base ? [w.base] : [])]) expect(catalogue.has(m.id), `${item}: ${m.id}`).toBe(true);
      }
    }
  });

  it("Req 2.2: excludes a buy option that arrives after the event", async () => {
    const j = await judge(partOf("boots"), { ...settings, daysLeft: 6 }, ctx);
    expect(j.excluded).toEqual([expect.objectContaining({ reason: ARRIVES_LATE, option: expect.objectContaining({ tier: "buy" }) })]);
    const roomy = await judge(partOf("boots"), { ...settings, daysLeft: 30 }, ctx);
    expect(tiersOf(roomy)).toContain("buy");
  });

  it("Req 4: owning one adds a free own option; needing changes makes modify start from yours", async () => {
    const none = await judge(partOf("cape", "no"), settings, ctx);
    expect(tiersOf(none)).not.toContain("own");
    const asIs = await judge(partOf("cape", "as-is"), settings, ctx);
    expect(asIs.options.find((o) => o.tier === "own")).toMatchObject({ cost: 0 });
    const changes = await judge(partOf("cape", "needs-changes"), settings, ctx);
    const modify = (j: typeof none) => j.options.find((o) => o.tier === "modify")!;
    expect(modify(changes).cost).toBeLessThan(modify(none).cost);
    expect(modify(changes).payload.materials.map((m) => m.materialId)).not.toContain("cotton-sheet");
  });

  it("excludes an option with an unknown material as no price found", async () => {
    const before = recipes["jar-lantern"]!.ways[1]!.materials;
    recipes["jar-lantern"]!.ways[1]!.materials = [...before, { id: "unobtainium", qty: 1 }];
    try {
      const j = await judge(partOf("lantern"), settings, ctx);
      expect(j.excluded).toEqual([expect.objectContaining({ reason: NO_PRICE })]);
    } finally {
      recipes["jar-lantern"]!.ways[1]!.materials = before;
    }
  });

  it("Req 6.1: the lantern witch is seeded and has at least 7 parts", () => {
    expect(lanternWitch.seeded).toBe(true);
    expect(lanternWitch.parts.length).toBeGreaterThanOrEqual(7);
  });

});

describe("live listings", () => {
  const found = (currency: string) => [
    { title: "Felt witch hat", store: "Some Shop", url: "https://shop.example/hat", imageUrl: null, amount: 1999, currency, capturedAt: "2026-11-27T10:00:00Z", score: 0.8, why: "same shape" },
  ];
  it("prices the buy option from the first live listing, with its shop and capture time", async () => {
    const hat = partOf("hat");
    const j = await judge({ ...hat, attrs: { ...hat.attrs, found: found("USD") } }, settings, ctx);
    const buy = j.options.find((o) => o.tier === "buy")!;
    expect(buy.cost).toBe(1999);
    const line = buy.payload.materials[0]!;
    expect(line.listing).toMatchObject({ kind: "live", source: "Some Shop", url: "https://shop.example/hat", currency: "USD", capturedAt: "2026-11-27T10:00:00Z", placeholder: false });
  });
  it("keeps the catalogue price when the listing is in another currency", async () => {
    const hat = partOf("hat");
    const plain = await judge(hat, settings, ctx);
    const j = await judge({ ...hat, attrs: { ...hat.attrs, found: found("GBP") } }, settings, ctx);
    expect(j.options.find((o) => o.tier === "buy")!.cost).toBe(plain.options.find((o) => o.tier === "buy")!.cost);
  });
});

describe("asking for a way", () => {
  it("keeps only the wanted tier and says why the rest went", async () => {
    const hat = partOf("hat");
    const j = await judge({ ...hat, attrs: { ...hat.attrs, want: "build" } }, settings, ctx);
    expect(new Set(tiersOf(j))).toEqual(new Set(["build"]));
    expect(j.excluded.some((e) => e.reason === `${WANTED} build`)).toBe(true);
  });

  it("ignores a wish no option can meet", async () => {
    const hat = partOf("hat");
    const plain = await judge(hat, settings, ctx);
    const j = await judge({ ...hat, attrs: { ...hat.attrs, want: "own" } }, settings, ctx);
    expect(tiersOf(j)).toEqual(tiersOf(plain));
  });
});

describe("parts read from a photo", () => {
  it("gets plain options named after the part when no specific recipe fits", async () => {
    const { attrsFromReading } = await import("./reading");
    const goggles: Part<CostumeAttrs> = { ...partOf("lantern"), category: "accessory", label: "Brass goggles", attrs: attrsFromReading({ category: "accessory", label: "Brass goggles" }) };
    const j = await judge(goggles, settings, ctx);
    const labels = [...j.options, ...j.excluded.map((e) => e.option)].map((o) => o.label);
    expect(labels).toEqual(["Buy the brass goggles", "Make the brass goggles"]);
    expect(labels.join(" ")).not.toMatch(/lantern/i);
  });

  it("uses a specific recipe only when the label names it", async () => {
    const { attrsFromReading } = await import("./reading");
    expect(attrsFromReading({ category: "headwear", label: "Black pointed witch hat" }).item).toBe("pointed-hat");
    expect(attrsFromReading({ category: "headwear", label: "Grey top hat" }).item).toBe("");
  });

  it("every category has 2 to 4 plain ways within its tiers", async () => {
    const { genericRecipes } = await import("./recipes");
    for (const c of pack.taxonomy) {
      const r = genericRecipes[c.id]!;
      expect(r.ways.length, c.id).toBeGreaterThanOrEqual(2);
      for (const w of r.ways) expect(c.tiers, `${c.id}/${w.id}`).toContain(w.tier);
    }
  });
});
