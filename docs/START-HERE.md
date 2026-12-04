# Start here

Ossuarium is a product, Skeleton Key is its engine: **picture in, plan out, on any pack**. The engine is generic. Domain knowledge lives in packs under `packs/<id>/`. Apps come later and sit on top.

![How the skeleton works: apps sit on the engine, a pack plugs into its steps](skeleton.svg)

## Pipeline
Read, Confirm, Model, Enumerate, Decide, Assemble, Verdict.

## The specs
All in `.kiro/specs/`:
- `skeleton/`: requirements, design, tasks for the engine and the pack contract.
- `sourcing-mcp/`: seeded and live listings, search links, evidence test.
- Apps are specified separately and built later on top of the skeleton.

Rules for the AI live in `.kiro/steering/`; hooks in `.kiro/hooks/skeleton.json`, explained in `docs/HOOKS.md`.

## Run the checks
`npm install`, then `npm run typecheck`, `npm run lint`, `npm test`, `npm run conformance -- <pack-id>`. `npm run check` runs typecheck and tests.

## Add a pack
Follow `.kiro/steering/new-pack.md` (`/new-pack` in Kiro), then `npm run conformance -- <pack-id>`. Do not edit `core/`. Plan on a day of work.

## Claims
Read `docs/HONESTY.md` before writing any number or claim.
