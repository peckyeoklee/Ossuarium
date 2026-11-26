---
inclusion: always
---
# Product

Working name: **Dissect** (rename before submission; "Ossuary", "Marrow" and "Autopsy" are already used by Kiroween 2026 repos).

Dissect is a Skeleton Crew entry for Kiroween 2026. One engine turns a photo of something you want to make into the cheapest plan you can actually do:

Photo → **Dissect** (list the parts) → **Confirm** (user fixes the parts) → **Judge** (options per part) → **Source** (dated prices) → **Solve** (pick one option per part) → **Assemble** (one plan).

- Each part has 2–4 options: `buy`, `own`, `modify`, `build`.
- The solver picks one option per part. It minimises cost within the user's budget, skill level and time.
- Apps are **packs** that plug in exactly four things: parts taxonomy, difficulty scale, sources, theme. Apps never change `core/`.

## Apps
- **Closet Necromancer** (`apps/closet-necromancer`): costume photo → cosplay build plan, shown on a body map, planned against an event deadline.
- **Witch's Kitchen** (`apps/witchs-kitchen`): dish photo → cook plan, shown as a cook timeline, with pantry swaps and steps sorted by skill.
- **Cross-pack link:** a costume part's `build` option may be a kitchen recipe (fake blood, papier-mâché paste, tea-dyed fabric). The kitchen solves that sub-plan first, and its cost, time and skill become the option's numbers.

## Audience
Someone making their first costume or dish, with one event, a fixed budget and a deadline. The product is global: never assume a country, currency, kitchen or store.

## Non-goals for the hackathon
Accounts, payments, a mobile app, a live Amazon or Google Shopping integration, affiliate revenue claims.
