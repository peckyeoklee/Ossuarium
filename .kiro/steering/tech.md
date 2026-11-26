---
inclusion: always
---
# Tech

- TypeScript everywhere. A web app (Vite + React), deployable as a static site plus one small API.
- `core/` is framework-free TypeScript with no UI code. Cost is an integer in the pack's objective unit (money in **cents**, papercraft in simplification points), time is integer **minutes**, skill is an integer **1–5**, paper geometry is in **mm**.
- The solver is the exact Pareto-frontier dynamic program from the prototype (`core/solver.ts`). Do not replace it with a heuristic.
- The vision step goes through one interface (`core/vision.ts`). Each pack folder ships its adapter (a model, a fixture, or papercraft's on-device stroke reader).
- Tests: `vitest` for examples, `fast-check` for properties. `npm run conformance` runs the pack conformance suite against every pack.
- The sourcing MCP server lives in `mcp/sourcing/` and is registered in `.kiro/settings/mcp.json`.
- Folders: `core/`, `packs/<pack-id>/`, `apps/<app>/`, `mcp/sourcing/`, `fixtures/`, `docs/`.
