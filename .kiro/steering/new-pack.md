---
inclusion: manual
---
# /new-pack

Create a new pack in `packs/<pack-id>/` from a one-line description. Budget: about a day of work, not a minute.

1. `categories.ts`: the part categories, each with its allowed kinds (`purchase`, `recipe`, `free`).
2. `shapes.ts`: category to shape prior. Default is a box; use `null` only for parts with no solid (glue, finish).
3. `skill.ts`: `skillScale`, levels 1 to 5, each with a label and one example.
4. `options.ts`: `options(part, ctx)` returns options with integer cents or null cost, `skill` and a tier label. Take prices from `ctx.price`, never fetch, never invent a price. A priced option needs source and date. If any option has kind `recipe`, add `recipes`.
5. `verdict.ts`: `verdict(plan)`, the one-line answer, with reasons when it fails.
6. `samples/`: at least one seeded sample. No budget is required.
7. `index.ts`: `export default definePack({ ... })`. Optional fields (`theme`, `judge`, `reader`, `links`, `realise`) only when the default is not enough, and `objective` only to override the default of integer cents.
8. Run `npm run conformance -- <pack-id>` and fix until it passes. Do not touch `core/`; `git diff --stat core/` must stay empty.
