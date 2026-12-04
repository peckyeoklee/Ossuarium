import { beforeEach, describe, expect, it } from "vitest";
import mcpSettings from "../../.kiro/settings/mcp.json?raw";
import recorded from "./fixtures/search-top-hat.json?raw";
import { clearCache, findListings, LIVE_TTL_MS, type Listing } from "./find";
import { answer } from "./server";
import { parseCatalog, type Fetch } from "./shopify";

// A real answer from the Shopify catalog (recorded 2026-11-27 for "costume top hat with feather"), trimmed to 3 products.
// No test touches the network: the fetch is injected.
const fetchOf = (text: string, calls: string[] = []): Fetch => async (_url, init) => {
  calls.push(init.body);
  return { ok: true, status: 200, text: async () => text };
};
const failing: Fetch = async () => ({ ok: false, status: 503, text: async () => "" });
const NOW = () => new Date("2026-12-03T12:00:00Z");
const q = { query: "costume top hat", unit: "piece", country: "US" };

beforeEach(clearCache);

describe("find_listings", () => {
  it("sourcing-evidence: every priced listing has source, URL, amount, currency, capture time and kind; no search link has a price; no myshopify URL", async () => {
    const { listings } = await findListings({ ...q, query: "witch hat" }, { fetch: fetchOf(recorded), now: NOW });
    const priced = listings.filter((l) => l.kind !== "search");
    expect(priced.length).toBeGreaterThan(0);
    for (const l of priced) {
      expect(["live", "seeded"]).toContain(l.kind);
      expect(l.source).not.toBe("");
      expect(l.url).toMatch(/^https:\/\//);
      expect(Number.isInteger(l.price!.cents)).toBe(true);
      expect(l.price!.currency).toMatch(/^[A-Z]{3}$/);
      expect(Number.isNaN(Date.parse(l.capturedAt))).toBe(false);
    }
    for (const l of listings) {
      if (l.kind === "search") expect(l.price).toBeUndefined();
      expect(new URL(l.url).host.endsWith(".myshopify.com")).toBe(false);
    }
  });

  it("lists priced first, cheapest first, then search links; live carries the capture time of the fetch", async () => {
    const { listings } = await findListings({ ...q, query: "witch top hat" }, { fetch: fetchOf(recorded), now: NOW });
    const kinds = listings.map((l) => l.kind);
    expect(kinds.lastIndexOf("live")).toBeLessThan(kinds.indexOf("search"));
    const cents = listings.filter((l) => l.price).map((l) => l.price!.cents);
    expect(cents).toEqual([...cents].sort((a, b) => a - b));
    expect(listings.filter((l) => l.kind === "live").every((l) => l.capturedAt === NOW().toISOString())).toBe(true);
    expect(listings.filter((l) => l.kind === "seeded").every((l) => l.capturedAt === "2026-12-03")).toBe(true);
  });

  it("falls back to seeded and search links, with no price invented, when there is no live source or it fails", async () => {
    for (const deps of [{ now: NOW }, { fetch: failing, now: NOW }]) {
      const { listings, notes } = await findListings({ ...q, query: "glitter unicorn horn" }, deps);
      expect(listings.every((l) => l.kind === "search" && l.price === undefined)).toBe(true);
      expect(listings.map((l) => l.title)).toEqual(["search on Amazon", "search on eBay", "search on Etsy"]);
      expect(notes.length).toBe(1);
    }
  });

  it("requires a country and builds search links only for stores with a site there", async () => {
    await expect(findListings({ ...q, country: "" })).rejects.toThrow(/country/);
    const { listings } = await findListings({ ...q, country: "NZ" }, { now: NOW });
    expect(listings.filter((l) => l.kind === "search").map((l) => l.source)).toEqual(["Etsy"]);
  });

  it("asks the catalog with the shipping country, and caches live prices for at most 10 minutes", async () => {
    const calls: string[] = [];
    let t = NOW().getTime();
    const deps = { fetch: fetchOf(recorded, calls), now: () => new Date(t) };
    await findListings(q, deps);
    expect(JSON.parse(calls[0]!).params.arguments.catalog.filters.ships_to).toEqual({ country: "US" });
    t += LIVE_TTL_MS - 1;
    await findListings(q, deps);
    expect(calls).toHaveLength(1);
    t += 2;
    const again = await findListings(q, deps);
    expect(calls).toHaveLength(2);
    expect(again.listings.find((l: Listing) => l.kind === "live")!.capturedAt).toBe(new Date(t).toISOString());
  });

  it("drops development stores from the catalog answer", () => {
    const product = (url: string) => ({ id: "gid://shopify/p/1", title: "Hat", variants: [{ url, price: { amount: 100, currency: "USD" } }] });
    const raw = JSON.stringify({ result: { structuredContent: { products: [product("https://dev.myshopify.com/x"), product("https://ok.example/y")] } } });
    expect(parseCatalog(raw).map((c) => c.url)).toEqual(["https://ok.example/y"]);
  });
});

describe("MCP server", () => {
  it("lists the find_listings tool", async () => {
    const tools = (await answer({ id: 1, method: "tools/list" })) as { tools: { name: string }[] };
    expect(tools.tools.map((t) => t.name)).toEqual(["find_listings"]);
  });

  it("is registered in .kiro/settings/mcp.json", () => {
    const s = JSON.parse(mcpSettings) as { mcpServers: Record<string, { command: string; args: string[] }> };
    expect(s.mcpServers.sourcing).toEqual({ command: "npx", args: ["--yes", "tsx", "mcp/sourcing/server.ts"] });
  });
});
