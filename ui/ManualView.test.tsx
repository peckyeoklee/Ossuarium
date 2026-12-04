import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { assertPrice } from "../core/types";
import type { Manual, Solid } from "../core/types";
import { batManual, batManualNoModel, ghostManual, PREVIEW_MANUALS, pumpkinManual, witchHatManual } from "./fixtures";
import { ManualView } from "./ManualView";
import { PriceInfo } from "./PriceInfo";
import { formatDay, formatTime, money, NO_PRICE as NO_PRICE_TEXT, priceWords } from "./price";

const html = renderToStaticMarkup(<ManualView manual={batManual} accent="pumpkin" />);
const text = html.replace(/<[^>]+>/g, " ");

describe("ManualView", () => {
  it("renders the cover, In the box and one panel per step", () => {
    expect(html).toContain("Cardboard bat");
    expect(html).toContain("In the box");
    expect((html.match(/class="sk-step"/g) ?? []).length).toBe(batManual.steps.length);
    expect((html.match(/class="sk-tile /g) ?? []).length).toBe(batManual.inTheBox.length);
    expect(html).toContain('data-accent="pumpkin"');
  });

  it("shows prices from integer cents and 'no price found' for null, never an estimate", () => {
    expect(text).toContain("$11.98");
    expect(text).toContain("$4.99");
    expect(text).toContain("no price found");
  });

  it("shows ×N for parts with copies and for steps that add more than one solid", () => {
    expect(html).toContain('aria-label="2 copies"');
    expect(html).toMatch(/class="sk-iso__callout"[^>]*>×2</);
  });

  it("offers price details through an ⓘ with aria-expanded, closed by default", () => {
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain("Example price, dated 1 Dec 2026");
  });

  it("uses no engine-speak or trademarks in the visible text", () => {
    // "1 pack" of card is shop English; the engine sense ("the pack says", "from the pack") must not show
    for (const word of ["REPLAYED", "SEEDED", "seeded", "replayed", "IKEA", "the pack", "pack's", "packs/"]) {
      expect(text.replace(/Flat-pack/gi, "")).not.toContain(word);
    }
  });

  it("shows 'Diagram unavailable' and keeps text and prices when the model is missing", () => {
    const empty = renderToStaticMarkup(<ManualView manual={batManualNoModel} />);
    expect((empty.match(/Diagram unavailable/g) ?? []).length).toBeGreaterThanOrEqual(batManual.steps.length);
    expect(empty).toContain("Attach the 2 wings");
    expect(empty).toContain("$11.98");
    expect(empty).not.toContain("<polygon");
  });

  it("says a made part comes from shared materials instead of repeating the whole pack's price per part", () => {
    expect(text).toContain("Shared materials");
    // the four card parts of the bat share one $4.99 pack of card; no tile shows that pack's cost as its own
    expect((html.match(/sk-price__shared/g) ?? []).length).toBe(batManual.inTheBox.filter((l) => l.how === "make").length);
  });

  it("drops notes that repeat the badge or the price, keeps the useful ones", () => {
    expect(html).not.toMatch(/class="sk-tile__note">(make|no price found)</i);
    expect(html).toContain('class="sk-tile__note">Folded from black card<');
    const one = (note: string, how: "make" | "missing") =>
      renderToStaticMarkup(<ManualView manual={{ ...batManual, inTheBox: [{ partId: "x", label: "X", copies: 1, how, cents: null, note }] }} hideToolbar />);
    expect(one("Make", "make")).not.toContain("sk-tile__note");
    const blocked = one("needs skill 4", "missing");
    expect(blocked).toContain("Needs skill level 4, above the level you chose");
    // blocked by skill is not "no price found"
    expect(blocked).not.toContain(NO_PRICE_TEXT);
  });

  it("hides the Print toolbar when asked", () => {
    expect(html).toContain("Print manual");
    expect(renderToStaticMarkup(<ManualView manual={batManual} hideToolbar />)).not.toContain("Print manual");
  });
});

const finalSolids = (m: Manual): Solid[] => m.steps[m.steps.length - 1]!.scene.solids;
const solidsOf = (m: Manual, partId: string) => finalSolids(m).filter((s) => s.partId === partId);
const lo = (s: Solid, k: number) => s.center[k]! - s.size[k]! / 2;
const hi = (s: Solid, k: number) => s.center[k]! + s.size[k]! / 2;

describe("fixtures (real engine output for the preview pack)", () => {
  it("has every price seeded from the UI preview fixture, with source and date", () => {
    for (const { manual } of PREVIEW_MANUALS) {
      for (const m of manual.materials) {
        assertPrice(m.price, m.key);
        expect(m.price).toMatchObject({ kind: "seeded", source: "UI preview fixture", url: "https://example.com/ui-fixture", currency: "USD" });
      }
    }
  });
  it("covers own, buy, make and missing in the bat, and across the four manuals", () => {
    expect(new Set(batManual.inTheBox.map((l) => l.how))).toEqual(new Set(["own", "buy", "make", "missing"]));
    for (const { manual } of PREVIEW_MANUALS.slice(1)) expect(new Set(manual.inTheBox.map((l) => l.how)).size).toBeGreaterThanOrEqual(2);
  });
  it("has one box line and one step per part, steps numbered from 1, root first", () => {
    for (const { manual } of PREVIEW_MANUALS) {
      const ids = manual.steps.flatMap((s) => s.partIds);
      expect(ids.sort()).toEqual(manual.inTheBox.map((l) => l.partId).sort());
      expect(manual.steps.map((s) => s.n)).toEqual(manual.steps.map((_, i) => i + 1));
      expect(manual.steps[0]!.onto).toBeNull();
    }
  });
  it("bat: wings flush on the left and right of the body, ears on the head's top, eyes and fangs on its front", () => {
    const [body] = solidsOf(batManual, "body");
    const [head] = solidsOf(batManual, "head");
    const wings = solidsOf(batManual, "wing");
    expect(wings.map((w) => w.kind)).toEqual(["cutout", "cutout"]);
    expect(wings.map((w) => Math.sign(w.center[0])).sort()).toEqual([-1, 1]);
    for (const w of wings) expect(w.center[0] < 0 ? hi(w, 0) : lo(w, 0)).toBeCloseTo(w.center[0] < 0 ? lo(body!, 0) : hi(body!, 0), 6);
    expect(wings[0]!.size[1]).toBeLessThan(wings[0]!.size[0]); // spread sideways, not sticking up
    for (const id of ["ear-l", "ear-r"]) expect(lo(solidsOf(batManual, id)[0]!, 1)).toBeCloseTo(hi(head!, 1), 6);
    for (const id of ["eye-l", "eye-r", "fang"]) for (const s of solidsOf(batManual, id)) expect(lo(s, 2)).toBeCloseTo(hi(head!, 2), 6);
  });
  it("pumpkin: a round body with a cylinder stem on top and cut-out face pieces on the front", () => {
    const [body] = solidsOf(pumpkinManual, "pumpkin");
    const [stem] = solidsOf(pumpkinManual, "stem");
    expect(body!.kind).toBe("sphere");
    expect(stem!.kind).toBe("cylinder");
    expect(lo(stem!, 1)).toBeCloseTo(hi(body!, 1), 6);
    for (const id of ["eye-l", "eye-r", "nose", "mouth"]) {
      const [s] = solidsOf(pumpkinManual, id);
      expect(s!.kind).toBe("cutout");
      expect(lo(s!, 2)).toBeCloseTo(hi(body!, 2), 6);
    }
  });
  it("ghost: a cut-out sheet body with a wavy hem and a sphere head on top", () => {
    const [sheet] = solidsOf(ghostManual, "sheet");
    const [head] = solidsOf(ghostManual, "head");
    expect(sheet!.kind).toBe("cutout");
    expect(sheet!.outline!.length).toBeGreaterThan(10);
    expect(head!.kind).toBe("sphere");
    expect(lo(head!, 1)).toBeCloseTo(hi(sheet!, 1), 6);
  });
  it("witch hat: a cone crown on a thin cylinder brim, with a ribbon band between them", () => {
    const [brim] = solidsOf(witchHatManual, "brim");
    const [band] = solidsOf(witchHatManual, "band");
    const [crown] = solidsOf(witchHatManual, "crown");
    expect(brim!.kind).toBe("cylinder");
    expect(brim!.size[1]).toBeLessThan(brim!.size[0] / 10);
    expect(crown!.kind).toBe("cone");
    expect(lo(band!, 1)).toBeCloseTo(hi(brim!, 1), 6);
    expect(lo(crown!, 1)).toBeCloseTo(hi(band!, 1), 6);
    expect(band!.size[0]).toBeGreaterThan(crown!.size[0]);
  });
});

describe("price words", () => {
  const base = { cents: 199, currency: "USD", source: "Shop", url: "https://example.com", capturedAt: "2026-12-04T14:02:00Z" } as const;
  it("says live, seeded and replayed in plain words", () => {
    expect(priceWords({ ...base, kind: "live" })).toEqual({ headline: "Checked just now", detail: "Captured 4 Dec 2026, 14:02 UTC" });
    expect(priceWords({ ...base, kind: "seeded" }).headline).toBe("Example price, dated 4 Dec 2026");
    expect(priceWords({ ...base, kind: "replayed" }).headline).toBe("Recorded reading");
  });
  it("formats dates and money without guessing", () => {
    expect(formatDay("2026-01-09")).toBe("9 Jan 2026");
    expect(formatDay("last week")).toBe("last week");
    expect(formatTime("2026-01-09")).toBeNull();
    expect(money(null)).toBe("no price found");
    expect(money(5)).toBe("$0.05");
  });
  it("PriceInfo renders nothing without a price and links to the source", () => {
    expect(renderToStaticMarkup(<PriceInfo />)).toBe("");
    const one = renderToStaticMarkup(<PriceInfo price={{ ...base, kind: "seeded" }} label="glue" />);
    expect(one).toContain('href="https://example.com"');
    expect(one).toContain('aria-label="Where the price for glue comes from"');
    expect(one).toContain("hidden");
  });
});
