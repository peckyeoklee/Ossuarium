---
inclusion: always
---
# Tech

- TypeScript everywhere. A web app (Vite + React), deployable as a static site plus one small API.
- `core/` is framework-free TypeScript with no UI code. Money is integer **cents**, time is integer **minutes**, skill is an integer **1–5**.
- The solver is the exact Pareto-frontier dynamic program from the prototype (`core/solver.ts`). Do not replace it with a heuristic.
- The vision step goes through one interface (`core/vision.ts`), so the model can be swapped or replaced by a fixture.
- Tests: `vitest` for examples, `fast-check` for properties. `npm run conformance` runs the pack conformance suite against every pack.
- The sourcing MCP server lives in `mcp/sourcing/` and is registered in `.kiro/settings/mcp.json`.
- Folders: `core/`, `packs/<pack-id>/`, `apps/<app>/`, `mcp/sourcing/`, `fixtures/`, `docs/`.
