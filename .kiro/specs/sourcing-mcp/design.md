# Design: sourcing-mcp

```
mcp/sourcing/
  server.ts          // MCP stdio server, one tool: price
  adapters/
    catalogue.ts     // fixtures/catalogue.json (default, offline)
    ebay.ts          // optional: eBay Browse API item_summary/search
    openprices.ts    // optional: Open Prices API (no key)
  catalogue.schema.json
```

Order of lookup: catalogue exact match → eBay (if keys) → Open Prices (grocery only) → `null`.

`.kiro/settings/mcp.json` entry:
```json
{ "mcpServers": { "sourcing": { "command": "npx", "args": ["tsx", "mcp/sourcing/server.ts"] } } }
```

Notes from research (round 8, `exp-sourcing.md`):
- eBay developer keys are self-serve; production access wording differs between eBay pages, so treat live eBay as optional and keep the catalogue as the demo path.
- Amazon PA-API and Google Shopping are not open to new developers, so they are out.
- Open Prices needs no key but coverage is thin, so it is a fallback only.
