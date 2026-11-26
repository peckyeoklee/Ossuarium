---
inclusion: always
---
# Product

Working name: **Dissect** (rename before submission; "Ossuary", "Marrow" and "Autopsy" are already used by Kiroween 2026 repos).

Dissect is a Skeleton Crew entry for Kiroween 2026. One engine turns a picture of something you want to make into the best plan you can actually do:

Input → **Dissect** (list the parts) → **Confirm** (user fixes the parts) → **Judge** (options per part) → **Solve** (pick one option per part) → **Assemble** (one plan) → **Verdict** (the pack's one-line answer).

- Each part has 2–4 options in the pack's own tiers (`buy`/`own`/`modify`/`build` for costume, `fold`/`flat`/`skip` for papercraft).
- The solver picks one option per part. It minimises the pack's objective (money, or simplification) within the user's budget, skill level and time.
- Apps are **packs** that plug in: tiers, parts taxonomy, difficulty scale, objective, judge, verdict, theme, fixtures, plus an input adapter. Apps never change `core/`.

## Apps
- **Monster Papercraft** (`apps/papercraft`, built first): a child draws a monster on an in-app canvas; a teacher or parent gets printable A4 paper nets with fold lines and glue tabs, and the verdict "Glues together · needs 3 sheets of A4". Drawings only, never photos of children.
- **Closet Necromancer** (`apps/closet-necromancer`): costume photo → cosplay build plan, shown on a body map, planned against an event deadline.
- **Witch's Kitchen** (`apps/witchs-kitchen`): dish photo → cook plan, shown as a cook timeline, with pantry swaps and steps sorted by skill.
- **Cross-pack link:** a costume part's `build` option may be a kitchen recipe (fake blood, papier-mâché paste, tea-dyed fabric). The kitchen solves that sub-plan first, and its cost, time and skill become the option's numbers.

## Audience
Someone making their first costume or dish, with one event, a fixed budget and a deadline. For papercraft: a teacher or parent planning a lesson, and a child aged 5 and up doing the building. The product is global: never assume a country, currency, kitchen or store.

## Non-goals for the hackathon
Accounts, payments, a mobile app, a live Amazon or Google Shopping integration, affiliate revenue claims.
