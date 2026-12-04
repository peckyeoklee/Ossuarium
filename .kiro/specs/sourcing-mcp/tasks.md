# Tasks: sourcing-mcp (trimmed to the skeleton)

A box is ticked only when its verifying test is green. On 4 Dec the docs session (3B) ran `npx vitest run mcp/sourcing --reporter=verbose` (8 passed) and called the server over stdio (`initialize`, `tools/list`, one `find_listings` call with `SOURCING_LIVE=0`).

- [x] 1. Server skeleton with `find_listings` and the search-link source. _Req 1, 3_
  - Test: `sourcing.test.ts` search-link cases. Status: green (`requires a country and builds search links only for stores with a site there`, `lists the find_listings tool`).
- [x] 2. Seeded catalogue: schema and hand-captured entries. _Req 2_
  - Test: `sourcing.test.ts` seeded-catalogue cases. Status: green (`falls back to seeded and search links, with no price invented, ...`).
- [x] 3. Evidence test. _Req 4_
  - Test: `sourcing-evidence` in mcp/sourcing/sourcing.test.ts. Status: green.
- [ ] 4. Register in `.kiro/settings/mcp.json` in the same commit that adds the server; call it once from Kiro chat. _Req 1_
  - Test: `.kiro/settings/mcp.json` parses and names the server. Status: `is registered in .kiro/settings/mcp.json` is green and the server answered over stdio. Left unticked: nobody has recorded a call from Kiro chat.

Optional, later (not required for the skeleton):
- [ ] 5. Live Shopify Global Catalog source with cache rules and the dev-store filter. Status: code in `mcp/sourcing/shopify.ts`; the cache (10 minutes) and dev-store tests pass against a mocked fetch. No real network call was made in a test, so left unticked.
- [ ] 6. `units.ts` pack size and price per unit.
- [ ] 7. eBay Browse source.
- [ ] 8. `find_matches` with a visual check. Status: not on this branch.
