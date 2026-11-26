# Design: sourcing-mcp (revision 2)

```
mcp/sourcing/
  server.ts            // MCP stdio server, tool: find_listings
  sources/
    shopify.ts         // Shopify Global Catalog (MCP endpoint https://catalog.shopify.com/api/ucp/mcp), live, no key
    catalogue.ts       // fixtures/catalogue.json, seeded
    ebay.ts            // optional, eBay Browse API, needs keys
    searchLinks.ts     // Amazon / eBay / Etsy search URLs per country, no price
  units.ts             // read pack size from titles and variants, price per unit
  cache.ts             // 10 min price cache, 24 h metadata cache, in memory only
catalogue.schema.json
```

```ts
type Unit = "sheet" | "m2" | "m" | "ml" | "g" | "piece";
interface Listing {
  title: string; url: string; source: string;
  kind: "priced" | "search";
  price?: { amount: number; currency: string; capturedAt: string; live: boolean; seeded: boolean;
            pack: { quantity: number; unit: Unit } | null; perUnit: number | null; shipping?: number };
}
```

The engine never imports this server. Apps and Kiro reach it over MCP; the engine receives an injected `Sourcer` (see engine-core Requirement 13) that an app implements by calling the tool.

## Research behind revision 2 (checked 2026-11-26)
| Source | Status | Reference |
| --- | --- | --- |
| Shopify Global Catalog / Shop MCP | Works, no key, country filter; price cache ≤ 10 min, no standing database | shop.dev/docs/catalog-api, shopify.dev/docs/agents/catalog |
| eBay Browse API | Keys needed; production access for Buy APIs may need an eBay Partner Network application (unverified until tried) | developer.ebay.com/api-docs/buy/static/buy-requirements.html |
| Amazon PA-API 5 | Retired | webservices.amazon.com/paapi5/documentation |
| Amazon Creators API | Needs an Associates account with 10 qualifying sales in 30 days | affiliate-program.amazon.com/creatorsapi/docs |
| Google Content API for Shopping | Shut down 2026-08-18; Merchant API is for merchants only | developers.google.com/shopping-content/guides/deprecation-and-sunset |
| OpenAI commerce protocol | Merchants upload feeds; no search API for other developers | developers.openai.com/commerce |
| Etsy Open API v3 | Key plus manual approval; forbids use for AI training without consent | etsy.com/legal/api |
