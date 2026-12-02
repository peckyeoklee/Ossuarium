---
inclusion: always
---
# Tech

- TypeScript everywhere. A web app (Vite + React), deployable as a static site plus one small API.
- `core/` is framework-free TypeScript with no UI code. Cost is an integer in the pack's objective unit (money in **cents**, papercraft in simplification points). Time is integer **hands-on minutes**: effort that adds up across parts. Elapsed time (evenings until an event, waiting for glue to dry) is a pack concern. Skill is an integer **1–5**. 3D models are in **mm**.
- The solver is the exact Pareto-frontier dynamic program from the prototype (`core/solver.ts`). Do not replace it with a heuristic.
- Reading goes through one interface (`core/vision.ts`). The engine ships a generic AI reader (the model call is injected, so `core/` holds no SDK or key) and a fixture reader. Packs add domain readers (papercraft's stroke reader), and the engine fuses readings by claim confidence.
- Reconstruction (picture → 3D proxy model) lives in `core/`, driven by the pack's shape priors. Packs never place solids themselves.
- Tests: `vitest` for examples, `fast-check` for properties. `npm run conformance` runs the pack conformance suite against every pack.
- The sourcing MCP server (`find_listings`: Shopify Global Catalog live, seeded catalogue, optional eBay, store search links) is specified in `.kiro/specs/sourcing-mcp/` but not built yet, so it is not registered in `.kiro/settings/mcp.json`. Register it in the same commit that adds `mcp/sourcing/server.ts`. The engine never calls it directly; apps inject a `Sourcer`.
- Folders: `core/`, `packs/<pack-id>/`, `apps/<app>/`, `evals/`, `mcp/sourcing/` (planned), `fixtures/`, `docs/`.
- Secrets: the AI reader calls models through OpenRouter. Its key is `OPENROUTER_API_KEY` in `.env` (template: `.env.example`), read by the eval or a server-side proxy only. Never commit a key, never ship it to the browser bundle.
