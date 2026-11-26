# Requirements: sourcing-mcp (revision 2)

## Introduction
A skeleton MCP server, `sourcing`, that is the only place shopping listings come from. It turns a material ("EVA foam sheet 5 mm", "160 gsm cardstock") and a country into listings with links. The same server is registered in `.kiro/settings/mcp.json`, so the Kiro agent can price materials during development, and the apps call it at runtime. It never invents a price.

Revision 2 is based on research done on 2026-11-26 (sources in `design.md`): the Shopify Global Catalog works live with no key and a country filter; eBay Browse needs keys; Amazon PA-API is retired and its Creators API needs 10 qualifying sales in 30 days; Google's Content API for Shopping shut down on 2026-08-18; OpenAI's commerce protocol has no search API for third parties.

## Glossary
- **Material**: a raw material a pack can ask for, with a search query and a unit (`sheet`, `m2`, `m`, `ml`, `g`, `piece`).
- **Listing**: one way to buy it: title, URL, source, kind (`priced` or `search`), and for priced listings the price with currency, capture time, pack size and price per unit.
- **Search link**: a plain link to a store's own search page for the material. It carries no price.

## Requirement 1: Tool `find_listings`
1. The server SHALL expose `find_listings(query: string, unit: string, country: string, max?: number)`.
2. It SHALL query sources in this order and return every listing found, priced listings first, cheapest price per unit first: Shopify Global Catalog (live), the seeded catalogue, eBay Browse (only when keys are configured), then search links.
3. Every priced listing SHALL carry source name, URL, amount in minor units, currency, capture time and whether it is `live` or `seeded`.
4. IF no source returns a priced listing THEN the tool SHALL still return search links, and SHALL NOT return an estimated price.
5. The server SHALL require a country (ISO 3166-1 alpha-2) and SHALL NOT assume one.

## Requirement 2: Shopify Global Catalog (live, primary)
1. The server SHALL call the catalog's `search_catalog` with the query, `ships_to` and `address_country` set to the country, and `available: true`.
2. Listing price and availability SHALL be cached for at most 10 minutes, and titles and images for at most 24 hours, per Shopify's catalog usage guidelines. The server SHALL NOT build a lasting product database from catalog results.
3. Attribution and tracking parameters in returned URLs SHALL be kept unchanged.
4. Listings from development stores (`*.myshopify.com` hosts) SHALL be dropped.

## Requirement 3: Seeded catalogue (demo, always available)
1. The server SHALL read `fixtures/catalogue.json`: about 50 entries, each copied by a person from a public shop page, with amount, currency, source, URL, pack size, unit and capture date. Nothing in it is fetched by code.
2. Seeded listings SHALL carry `seeded: true`, and the UI SHALL show "seeded" and the capture date.

## Requirement 4: Pack size and price per unit
1. WHEN a listing's pack size can be read (e.g. "25 sheets", "30 x 40 cm", "16 x 59 in roll") THEN the server SHALL return the price per requested unit.
2. IF the pack size cannot be read THEN the listing SHALL be returned with `perUnit: null` and labelled "pack size unknown", and SHALL NOT be used to cost a plan.

## Requirement 5: Search links (no price)
1. The server SHALL build search links for Amazon, eBay and Etsy using the store's site for the country when it has one (for example amazon.co.uk for GB, amazon.de for DE), and SHALL omit a store that has no site for that country.
2. A search link SHALL be labelled "search on <store>" and SHALL never show a price.

## Requirement 6: eBay Browse (optional)
1. WHERE eBay credentials are configured THE server SHALL query the eBay Browse API for the country's marketplace, returning item price and shipping as separate fields.
2. eBay listing data older than 6 hours SHALL show its age.
3. IF credentials are missing or the call fails THEN the server SHALL continue with the other sources without an error to the user.

## Requirement 7: Excluded sources
1. The server SHALL NOT call Amazon or Google Shopping APIs, SHALL NOT use resellers that scrape search engines, and SHALL NOT scrape any site.
2. The UI SHALL make no revenue or affiliate claims.

## Requirement 8: Evidence test
1. A test SHALL check that every priced listing has source, URL, amount, currency and capture time, that no search link has a price, and that no `*.myshopify.com` URL is returned.
