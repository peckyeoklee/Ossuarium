# Requirements: pack-contract

## Introduction
A pack is how an app plugs into the engine. A pack supplies exactly four things (taxonomy, difficulty, sources, theme) plus optional sub-plans. Proof of the skeleton: two packs with no shared code, both passing the same conformance suite, and no change to `core/` between them.

## Glossary
- **Pack**: a folder `packs/<id>/` that exports one `definePack({...})`.
- **Conformance suite**: the property tests every pack must pass, run by `npm run conformance -- <id>`.
- **Sub-plan**: an option in one pack whose cost and time come from solving a plan in another pack.

## Requirement 1: Shape
**User story:** As a pack author, I want one small interface, so that a new app is a day of work and not a fork.
1. A pack SHALL export `id`, `name`, `taxonomy`, `difficulty`, `sources`, `theme` and, optionally, `subPlans`.
2. `taxonomy` SHALL be a non-empty list of categories, each with a unique `id`, a label, and 1 to 4 allowed tiers.
3. `difficulty` SHALL define exactly 5 levels (1 to 5), each with a label and at least one example task.
4. `sources` SHALL map each taxonomy category to a list of source ids known to the sourcing MCP server, or to `null` when no source exists.
5. `theme` SHALL name one layout from `bodyMap`, `timeline` or `grid`, plus colour tokens and copy strings.

## Requirement 2: Isolation
1. A pack SHALL NOT import from any other `packs/*` folder.
2. A pack SHALL NOT import from `core/` anything other than types and `definePack`.
3. WHEN a second pack is added THEN no file in `core/` SHALL need to change.

## Requirement 3: Conformance properties (run on every pack)
1. For any generated part list drawn from the pack's taxonomy, the engine SHALL produce a `Result` that satisfies engine-core Requirement 5 (1–8).
2. Every option the pack's judge hints produce SHALL have a tier allowed for its category and a skill between 1 and 5.
3. For every category whose `sources` is not `null`, a seeded price lookup SHALL return a price with source, URL, currency and date.
4. For every category whose `sources` is `null`, every `buy` option SHALL be shown as "no price found" and excluded from solving.
5. Every `subPlans` reference SHALL name an existing pack and a recipe or plan id that exists in that pack.
6. The pack's demo fixture SHALL solve to a feasible plan at its stated budget, and to an infeasible result with at least one reason at 25% of that budget.

## Requirement 4: Sub-plans
1. WHEN a pack declares `subPlans[categoryId] = { pack, planId }` THEN the engine SHALL offer a `build` option for that category whose values come from solving `planId` in `pack`.
2. A sub-plan SHALL NOT itself contain sub-plan references.
