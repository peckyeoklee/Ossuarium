---
inclusion: fileMatch
fileMatchPattern: "packs/**"
---
# Pack rules

The contract is listed once, in `.kiro/specs/skeleton/requirements.md` (R8) and `design.md`. When editing anything in `packs/`:
- A pack's default export is `definePack({...})` from `core/pack.ts`.
- Required: `id`, `name`, `categories` (each with allowed kinds), `shapes` (category to shape prior, default box), `skillScale` (1 to 5, each level with a label and an example), `options(part, ctx)`, `objective`, `verdict(plan)`, `samples`.
- Optional, with core defaults: `theme`, `judge`, `reader`, `links`, `realise`, `subPlans` (typed stub, designed not built). `recipes` is required only when any option has kind `recipe`.
- Option: `kind` (`purchase`, `recipe` or `free`), a pack-defined tier label, `skill` 1 to 5, `cost` in integer cents or null (unpriced), optional `covers`. A priced option needs source and date.
- Prices arrive as `ctx.price`. A pack never fetches.
- A pack must not import from another pack's folder, and from `core/` only types, `definePack` and the reader interface.
- A pack must not modify `core/`. If the contract seems insufficient, stop and propose a change to the skeleton spec instead.
- After any change, `npm run conformance -- <pack-id>` must pass.
#[[file:core/pack.ts]]
