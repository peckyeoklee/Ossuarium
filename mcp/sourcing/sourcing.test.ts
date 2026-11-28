import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { chooseFirst, clearCache, findMatches, parseScores, type Match, type VisionCall } from "./find";
import { catalogRequest, parseCatalog, thumb, type Fetch } from "./shopify";

// A real answer from the Shopify catalog (2026-11-27, crop of a top hat + "costume top hat with feather"), trimmed to 3 products.
const RECORDED = readFileSync(new URL("./fixtures/search-top-hat.json", import.meta.url), "utf8");
const fetchOf = (text: string, calls: string[] = []): Fetch => async (_url, init) => {
  calls.push(init.body);
  return { ok: true, status: 200, text: async () => text };
};
const crop = { contentType: "image/jpeg", base64: "AAAA" };
const NOW = () => new Date("2026-11-27T12:00:00Z");

describe("Shopify catalog", () => {
  it("asks with the image, the words and the shipping country", () => {
    const req = catalogRequest({ query: "top hat", image: crop, country: "GB" }, "https://p.example/profile.json");
    const catalog = req.params.arguments.catalog as Record<string, any>;
    expect(catalog.like[0].image).toEqual({ content_type: "image/jpeg", data: "AAAA" });
    expect(catalog.filters.ships_to).toEqual({ country: "GB" });
    expect(req.params.arguments.meta["ucp-agent"].profile).toBe("https://p.example/profile.json");
  });

  it("never assumes a country", () => {
    expect(() => catalogRequest({ query: "hat", country: "" }, "p")).toThrow(/country/);
  });

  it("reads products into candidates with price, currency, store and link", () => {
    const c = parseCatalog(RECORDED);
    expect(c.length).toBeGreaterThan(0);
    for (const x of c) {
      expect(x.url).toMatch(/^https:\/\//);
      expect(new URL(x.url).host.endsWith(".myshopify.com")).toBe(false);
      expect(Number.isInteger(x.amount)).toBe(true);
      expect(x.currency).toMatch(/^[A-Z]{3}$/);
      expect(x.store).not.toBe("");
    }
  });

  it("drops development stores and unavailable variants", () => {
    const product = (url: string, available = true) => ({ id: "gid://shopify/p/1", title: "Hat", variants: [{ url, price: { amount: 100, currency: "USD" }, availability: { available } }] });
    const raw = JSON.stringify({ result: { structuredContent: { products: [product("https://dev.myshopify.com/x"), product("https://ok.example/x", false), product("https://ok.example/y")] } } });
    expect(parseCatalog(raw).map((c) => c.url)).toEqual(["https://ok.example/y"]);
  });

  it("surfaces catalog errors", () => {
    expect(() => parseCatalog(JSON.stringify({ error: { message: "UCP discovery failed", data: { content: "profile unreachable" } } }))).toThrow(/profile unreachable/);
  });

  it("asks the Shopify CDN for small thumbnails only", () => {
    expect(thumb("https://cdn.shopify.com/a.jpg")).toBe("https://cdn.shopify.com/a.jpg?width=256");
    expect(thumb("https://other.example/a.jpg")).toBe("https://other.example/a.jpg");
  });
});

describe("visual check", () => {
  it("reads scores even when the model's JSON is loose", () => {
    const text = 'Here: {"scores":[{"image":2,"score":0.85,"why":"same "brown" felt"},{"image":3,"score":0.3,"why":"a cap"}]}';
    const s = parseScores(text, 2);
    expect(s.get(0)?.score).toBe(0.85);
    expect(s.get(1)?.score).toBe(0.3);
  });

  it("puts first the cheapest match that looks nearly as close as the best", () => {
    const m = (amount: number, score: number) => ({ amount, score }) as Match;
    expect(chooseFirst([m(11925, 0.85), m(4898, 0.8), m(1000, 0.5)]).map((x) => x.amount)).toEqual([4898, 11925, 1000]);
  });
});

describe("findMatches", () => {
  beforeEach(clearCache);

  it("keeps the closest matches the visual check passes, with evidence on every one", async () => {
    const n = parseCatalog(RECORDED).length;
    const vision: VisionCall = async ({ images }) => {
      expect(images[0]).toMatch(/^data:image\/jpeg;base64,/);
      expect(images).toHaveLength(n + 1);
      return { text: JSON.stringify({ scores: [{ image: 2, score: 0.9, why: "same hat" }, { image: 3, score: 0.2, why: "a cap" }] }), cost: 0.0003 };
    };
    const r = await findMatches({ label: "top hat", country: "US", crop }, { fetch: fetchOf(RECORDED), vision, now: NOW });
    expect(r.ranking).toBe("checked");
    expect(r.matches).toHaveLength(1);
    expect(r.matches[0]!.why).toBe("same hat");
    expect(r).toMatchObject({ source: "Shopify Global Catalog", capturedAt: "2026-11-27T12:00:00.000Z" });
  });

  it("falls back to the catalog's order, and says so, when the check fails", async () => {
    const vision: VisionCall = async () => {
      throw new Error("model down");
    };
    const r = await findMatches({ label: "top hat", country: "US", crop }, { fetch: fetchOf(RECORDED), vision, now: NOW });
    expect(r.ranking).toBe("catalog");
    expect(r.note).toMatch(/model down/);
    expect(r.matches.length).toBeGreaterThan(0);
  });

  it("caches a search for at most 10 minutes", async () => {
    const calls: string[] = [];
    let t = NOW().getTime();
    const deps = { fetch: fetchOf(RECORDED, calls), now: () => new Date(t) };
    await findMatches({ label: "hat", country: "US" }, deps);
    t += 9 * 60 * 1000;
    await findMatches({ label: "hat", country: "US" }, deps);
    expect(calls).toHaveLength(1);
    t += 2 * 60 * 1000;
    await findMatches({ label: "hat", country: "US" }, deps);
    expect(calls).toHaveLength(2);
  });
});
