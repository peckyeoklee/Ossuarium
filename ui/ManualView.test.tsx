import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { assertPrice } from "../core/types";
import { batManual, batManualNoModel } from "./fixtures";
import { ManualView } from "./ManualView";
import { PriceInfo } from "./PriceInfo";
import { formatDay, formatTime, money, priceWords } from "./price";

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
    expect(text).toContain("$1.80");
    expect(text).toContain("no price found");
  });

  it("shows ×N for parts with copies and for steps that add more than one solid", () => {
    expect(html).toContain('aria-label="2 copies"');
    expect(html).toMatch(/class="sk-iso__callout"[^>]*>×2</);
  });

  it("offers price details through an ⓘ with aria-expanded, closed by default", () => {
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain("Copied by hand on 1 Dec 2026");
  });

  it("uses no engine-speak or trademarks in the visible text", () => {
    for (const word of ["REPLAYED", "SEEDED", "seeded", "replayed", "IKEA", "pack"]) {
      expect(text.replace(/Flat-pack/gi, "")).not.toContain(word);
    }
  });

  it("shows 'Diagram unavailable' and keeps text and prices when the model is missing", () => {
    const empty = renderToStaticMarkup(<ManualView manual={batManualNoModel} />);
    expect((empty.match(/Diagram unavailable/g) ?? []).length).toBeGreaterThanOrEqual(batManual.steps.length);
    expect(empty).toContain("Attach the 2 wings to the body");
    expect(empty).toContain("$11.98");
    expect(empty).not.toContain("<polygon");
  });

  it("hides the Print toolbar when asked", () => {
    expect(html).toContain("Print manual");
    expect(renderToStaticMarkup(<ManualView manual={batManual} hideToolbar />)).not.toContain("Print manual");
  });
});

describe("fixture", () => {
  it("has every price seeded from the UI preview fixture, with source and date", () => {
    for (const m of batManual.materials) {
      assertPrice(m.price, m.key);
      expect(m.price).toMatchObject({ kind: "seeded", source: "UI preview fixture", url: "https://example.com/ui-fixture", currency: "USD" });
    }
  });
  it("covers own, buy, make and missing", () => {
    expect(new Set(batManual.inTheBox.map((l) => l.how))).toEqual(new Set(["own", "buy", "make", "missing"]));
  });
  it("has one box line and one step per part, steps numbered from 1, root first", () => {
    const ids = batManual.steps.flatMap((s) => s.partIds);
    expect(ids.sort()).toEqual(batManual.inTheBox.map((l) => l.partId).sort());
    expect(batManual.steps.map((s) => s.n)).toEqual(batManual.steps.map((_, i) => i + 1));
    expect(batManual.steps[0]!.onto).toBeNull();
  });
});

describe("price words", () => {
  const base = { cents: 199, currency: "USD", source: "Shop", url: "https://example.com", capturedAt: "2026-12-04T14:02:00Z" } as const;
  it("says live, seeded and replayed in plain words", () => {
    expect(priceWords({ ...base, kind: "live" })).toEqual({ headline: "Checked just now", detail: "Captured 4 Dec 2026, 14:02 UTC" });
    expect(priceWords({ ...base, kind: "seeded" }).headline).toBe("Copied by hand on 4 Dec 2026");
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
