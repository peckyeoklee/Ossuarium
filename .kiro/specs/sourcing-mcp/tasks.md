# Tasks: sourcing-mcp (trimmed to the skeleton)

Nothing is ticked: a box is ticked only when its verifying test is green, and nothing has been run green. Code exists on origin/closet-necromancer, unverified.

- [ ] 1. Server skeleton with `find_listings` and the search-link source. _Req 1, 3_
  - Test: `sourcing.test.ts` search-link cases. Status: code exists on origin/closet-necromancer, unverified.
- [ ] 2. Seeded catalogue: schema and hand-captured entries. _Req 2_
  - Test: `sourcing.test.ts` seeded-catalogue cases. Status: not started.
- [ ] 3. Evidence test. _Req 4_
  - Test: `sourcing-evidence` in mcp/sourcing/sourcing.test.ts. Status: not started.
- [ ] 4. Register in `.kiro/settings/mcp.json` in the same commit that adds the server; call it once from Kiro chat. _Req 1_
  - Test: `.kiro/settings/mcp.json` parses and names the server. Status: not started.

Optional, later (not required for the skeleton):
- [ ] 5. Live Shopify Global Catalog source with cache rules and the dev-store filter. Status: code exists on origin/closet-necromancer, unverified.
- [ ] 6. `units.ts` pack size and price per unit.
- [ ] 7. eBay Browse source.
- [ ] 8. `find_matches` with a visual check. Status: code exists on origin/closet-necromancer, unverified.
