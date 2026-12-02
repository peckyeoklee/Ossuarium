# Tasks: sourcing-mcp (revision 2)

- [ ] 1. Server skeleton with `find_listings` and the search-link source only. _Req 1, 5_
- [ ] 2. `units.ts`: pack-size reading and price per unit, with property tests. _Req 4_
- [ ] 3. Seeded catalogue: schema and ~50 hand-captured entries for the papercraft and costume materials. _Req 3_
- [x] 4. Shopify Global Catalog source with the cache rules and dev-store filter. _Req 2_
- [ ] 5. Register in `.kiro/settings/mcp.json` in the same commit (done for `find_matches`); call it once from Kiro chat. _Req 1_
- [ ] 6. Evidence test. _Req 8_
- [ ] 7. Optional eBay Browse source. _Req 6_
- [x] 8. `find_matches`: crop + label to the catalog, visual check through OpenRouter, 10 min cache, MCP stdio server. _Req 9_
- [ ] 9. Host our own UCP agent profile with the deployed app and set `UCP_AGENT_PROFILE`. _Req 9_
- [ ] 10. Optional eBay `search_by_image` as a second visual source. _Req 9.6_
