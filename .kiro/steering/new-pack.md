---
inclusion: manual
---
# /new-pack

Create a new pack in `packs/<pack-id>/` from a one-line description.

1. Write `taxonomy.ts`: tiers, then 4–12 part categories in assembly order, each with what the adapter should look for.
2. Write `difficulty.ts`: map the domain's own levels onto skill 1–5 with one example task per level.
3. Write `judge.ts`: 2–4 options per part with integer cost (in the pack's objective unit), minutes and skill. Priced packs call the `sourcing` MCP tool and never make up prices; a missing price is an excluded option with "no price found".
4. Write `verdict.ts`: the one-line answer for this domain, with reasons when it fails.
5. Write `theme.ts`: name, colours as tokens, layout (`bodyMap`, `timeline`, `grid` or `sheets`), copy.
6. Write `adapter.ts` and at least one seeded fixture.
7. Run `npm run conformance -- <pack-id>` and fix until it passes. Do not touch `core/`.
