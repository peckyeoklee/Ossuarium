# Requirements: sourcing-mcp

> Status: not built. `.kiro/settings/mcp.json` does not register it until `mcp/sourcing/server.ts` exists, so Kiro does not try to start a missing server.

## Introduction
A small MCP server (`mcp/sourcing`) that is the only place prices come from. It never invents a price. Registered in `.kiro/settings/mcp.json` so Kiro and the app use the same tool.

## Requirement 1: Tool `price`
1. The server SHALL expose a tool `price(query: string, sources: string[], currency?: string)`.
2. WHEN a price is found THEN the tool SHALL return `{ amount, currency, source, url, capturedAt, shipping? }`.
3. IF no source returns a price THEN the tool SHALL return `null`, never an estimate.

## Requirement 2: Seeded catalogue (default)
1. The server SHALL read `fixtures/catalogue.json`, about 50 entries, each with amount, currency, source, URL and capture date.
2. WHEN a result comes from the catalogue THEN it SHALL carry `seeded: true` and the UI SHALL show its capture date.

## Requirement 3: eBay Browse (optional)
1. WHERE eBay credentials are configured THE server SHALL query the eBay Browse API and return item price and shipping as separate fields.
2. IF eBay credentials are missing or the call fails THEN the server SHALL fall back to the catalogue without error to the user.

## Requirement 4: Open Prices (optional)
1. WHERE enabled, the server SHALL query Open Prices for grocery items, and SHALL use its result only when it has at least 3 prices from the last 12 months.

## Requirement 5: Excluded sources
1. The server SHALL NOT call Amazon or Google Shopping APIs, or scrape any site whose terms forbid it.
