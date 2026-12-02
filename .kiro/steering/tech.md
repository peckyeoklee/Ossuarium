---
inclusion: always
---
# Tech

- TypeScript monorepo. Vite + React for apps, deployable as a static site plus one small API. Tests: `vitest` for examples, `fast-check` for properties.
- Scripts: `typecheck`, `lint`, `test`, `conformance`, `check` (typecheck + test). Hook-only scripts `laws`, `evidence` and `spec-sync` are listed as task T-4.1 in `.kiro/specs/skeleton/tasks.md` and are not in `package.json` yet.
- Folders: `core/`, `packs/<pack-id>/`, `apps/<app>/`, `mcp/sourcing/`, `fixtures/`, `docs/`, `evals/`.
- `core/` is framework-free TypeScript with no UI code. Money is **integer cents** everywhere in core, shown as dollars. A pack may override the objective's unit, format and comparison. Skill is an integer **1 to 5**. Models are in **mm**.
- Decision rule: per part, the engine chooses the option with the best objective within the user's skill, ties broken by lower skill then lower option id. Options with null cost are shown but not chosen while a priced option exists. `maxMakes` (optional, default unlimited) caps `recipe` selections. The 11 rules are in `.kiro/specs/skeleton/requirements.md` (R2.1, R5, R6.2).
- Reading goes through one injected reader function. `core/` imports no model SDK and reads no key.
- `core/model.ts` (at most 120 lines) builds the model from the part tree and the pack's shape priors. Packs never place solids themselves unless they supply `realise`.
- `npm run conformance` runs the pack conformance suite; `npm run conformance -- <id>` runs one pack.
- Sourcing server (`mcp/sourcing/`, `find_listings`, seeded catalogue, search links) is specified in `.kiro/specs/sourcing-mcp/` and is not built on this branch. Register it in `.kiro/settings/mcp.json` only in the commit that adds `mcp/sourcing/server.ts`. The engine never calls it; apps inject prices as `ctx.price`.
- Key-name rule: the reader's key is one generic reader key, read only by a server-side proxy or an eval, never by `core/` and never shipped to the browser. `OPENROUTER_API_KEY` in `.env` is the template used (see `.env.example`). Never commit a key.

## Honest claims
- Never claim "live prices", "cheapest in the market", any compliance or safety certification claim, or any Crew status.
- A new pack is "a day of work", not "one minute".
- Proof that the engine is generic: an empty `git diff --stat core/` after adding a pack, plus conformance going red on a deliberately broken pack and green when fixed.
- Test, eval and accuracy numbers come only from real committed output. Write "not run" when not run.
- Templates: `docs/HONESTY.md`.
