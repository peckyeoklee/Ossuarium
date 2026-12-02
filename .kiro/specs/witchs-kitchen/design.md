# Design: witchs-kitchen

## Pack (`packs/kitchen/`)
| Category | Tiers | Example options (skill) |
| --- | --- | --- |
| base | buy, own, build | buy a loaf (1), no-knead bread (2) |
| sauce | buy, own, build | jar mayonnaise (1), whisk it (3) |
| pickle | buy, own, build | jar pickled onion (1), quick pickle (1) |
| protein | buy, own, modify, build | buy cooked (1), roast (2) |
| craft | buy, build | flour paste (1), tea-dye bath (1), fake blood (1) |
| veg | _to decide_ | _to decide_ |
| topping | _to decide_ | _to decide_ |
| drink | _to decide_ | _to decide_ |

The last three rows are required by Requirement 1.1 but were missing from this table. Their tiers and examples still need to be decided before task 1.

## Difficulty scale
1 stir and mix · 2 basic heat and timing · 3 emulsions, dough handling · 4 multi-step timing · 5 specialist technique.

## Theme
`layout: "timeline"`, cauldron-green tokens.

## Timeline
Steps are sorted by a simple rule in the app layer: background steps first, then by start-time back from the serve time. This is display ordering only; the engine's solve is unchanged.

## Sub-plan plans
`plans/fake-blood.ts`, `plans/flour-paste.ts`, `plans/tea-dye-bath.ts`. Each is a part list with options and prices, solved by the same engine. Recipes come from sources we can cite, or are written by us; no copied recipe text.

## Fixture
An everyday dish photo we took ourselves, labelled "seeded", with 6+ components.
