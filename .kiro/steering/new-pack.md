---
inclusion: manual
---
# /new-pack

Create a new pack in `packs/<pack-id>/` from a one-line description.

1. Write `taxonomy.ts`: 4–12 part categories, each with what the vision step should look for.
2. Write `difficulty.ts`: map the domain's own levels onto skill 1–5 with one example task per level.
3. Write `sources.ts`: seeded catalogue entries (price, currency, shop, url, captured date) for at least one option per category. No made-up prices: mark gaps as `null`.
4. Write `theme.ts`: name, colours as tokens, plan layout (`bodyMap`, `timeline` or `grid`), tier labels.
5. Run `npm run conformance -- <pack-id>` and fix until it passes. Do not touch `core/`.
