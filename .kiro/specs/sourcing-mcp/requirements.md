# Requirements: sourcing-mcp (trimmed to the skeleton)

## Introduction
A small MCP server, `sourcing`, is the only place shopping listings come from. It turns a material and a country into listings with links, and it never invents a price. The skeleton needs only `find_listings`, a seeded catalogue, search links and an evidence test. `find_matches` and eBay are optional and later. The skeleton's `ctx.price` and `links` module (see `.kiro/specs/skeleton`) are fed from this server by an app; core never imports it.

Trimmed on 2 Dec 2026 from revision 2. Removed from the skeleton scope: the visual-match requirement (old Req 9, `find_matches`), the UCP profile task, and `search_by_image`. The code for them stays on `origin/closet-necromancer`.

## Glossary
- **Material**: a raw material with a search query and a unit (`sheet`, `m2`, `m`, `ml`, `g`, `piece`).
- **Listing**: one way to buy it: title, URL, source, kind (`priced` or `search`), and for priced listings the amount, currency, capture time and kind (`live` or `seeded`). The `replayed` price kind is set by the core replay reader, never by this server.
- **Search link**: a plain link to a store's search page. It carries no price.

## Requirement 1: Tool `find_listings`
1. The server SHALL expose `find_listings(query: string, unit: string, country: string, max?: number)`.
2. It SHALL return priced listings first (cheapest listed price first; ordering by price per unit needs the optional pack-size reading, task 6), then search links, drawing on the seeded catalogue and, when available, the live Shopify source.
3. Every priced listing SHALL carry source name, URL, amount in integer cents, currency, capture time and a kind that is `live` or `seeded`.
4. IF no source returns a priced listing THEN the tool SHALL still return search links, and SHALL NOT return an estimated price.
5. The server SHALL require a country (ISO 3166-1 alpha-2) and SHALL NOT assume one.

## Requirement 2: Seeded catalogue (always available)
1. The server SHALL read `fixtures/catalogue.json`: entries copied by a person from a public shop page, each with amount, currency, source, URL, pack size, unit and capture date. Nothing in it is fetched by code.
2. Seeded listings SHALL carry kind `seeded`, and any UI SHALL show "seeded" and the capture date.

## Requirement 3: Search links (no price)
1. The server SHALL build search links for Amazon, eBay and Etsy using the store's site for the country when it has one, and SHALL omit a store that has none.
2. A search link SHALL be labelled "search on <store>" and SHALL never show a price.

## Requirement 4: Evidence test
1. A test SHALL check that every priced listing has source, URL, amount, currency, capture time and kind, that no search link has a price, and that no `*.myshopify.com` URL is returned.

## Requirement 5: Excluded sources
1. The server SHALL NOT call Amazon or Google Shopping APIs, SHALL NOT use resellers that scrape search engines, and SHALL NOT scrape any site.
2. The UI SHALL make no revenue or affiliate claims.

## Optional, later (not part of the skeleton)
- Live Shopify Global Catalog source (no key, country filter, price cache at most 10 minutes). Code exists on origin/closet-necromancer, unverified.
- Pack size and price per unit reading from titles.
- eBay Browse source (needs keys).
- `find_matches` (visual matches through a vision model; the key is the reader's key, read only by this server, with `OPENROUTER_API_KEY` as the template used).
