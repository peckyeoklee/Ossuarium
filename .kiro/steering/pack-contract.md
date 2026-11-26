---
inclusion: fileMatch
fileMatchPattern: "packs/**"
---
# Pack rules

When editing anything in `packs/`:
- A pack exports exactly the `Pack` interface in `core/pack.ts`: `taxonomy`, `difficulty`, `sources`, `theme` and an optional `subPlans` map.
- A pack must not import from another pack's folder, and must not import anything from `core/` except types and `definePack`.
- A pack must not modify `core/`. If the contract seems insufficient, stop and propose a change to the `pack-contract` spec instead.
- After any change, `npm run conformance -- <pack-id>` must pass.
#[[file:core/pack.ts]]
