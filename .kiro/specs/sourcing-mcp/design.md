# Design: sourcing-mcp (trimmed to the skeleton)

```
mcp/sourcing/
  server.ts            // MCP stdio server, tool: find_listings
  catalogue.ts         // fixtures/catalogue.json, seeded
  searchLinks.ts       // Amazon / eBay / Etsy search URLs per country, no price
```

```ts
interface Listing {
  title: string; url: string; source: string;
  kind: "priced" | "search";
  price?: { cents: number; currency: string; capturedAt: string; live: boolean; seeded: boolean };
}
```

Core never imports this server. An app calls the tool and passes the result to the engine as `ctx.price` and to the pack's `links` module. Money is integer cents.

The sourcing server is registered in `.kiro/settings/mcp.json` only in the commit that adds it (today the file is `{ "mcpServers": {} }`).

## Optional, later
`shopify.ts` (live catalogue, price cache at most 10 minutes, titles at most 24 hours, drop `*.myshopify.com`), `units.ts`, `cache.ts`, `ebay.ts`, `find_matches` and `openrouter.ts`. On `origin/closet-necromancer`: `mcp/sourcing/{find.ts,openrouter.ts,server.ts,shopify.ts,sourcing.test.ts}`, unverified.

## Research note (checked 2026-11-26, not re-checked)
Amazon PA-API is retired; the Amazon Creators API needs qualifying sales; Google's Content API for Shopping shut down 2026-08-18; OpenAI's commerce protocol has no search API for third parties; Etsy needs a key plus approval. These are the reasons the skeleton uses seeded data and search links first. Sources are listed in the previous revision's design (`git show origin/closet-necromancer:.kiro/specs/sourcing-mcp/design.md`).
