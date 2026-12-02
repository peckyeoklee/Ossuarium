# Requirements: pack-contract

## Introduction
A pack is how an app plugs into the engine. Proof of the skeleton: packs with no shared code, all passing the same conformance suite, and no change to `core/` between them.

Revision 2 (monster-papercraft): the first contract assumed every app shops for the cheapest plan. Papercraft's verdict is "can it be glued together", its cost is simplification, not money, and its tiers are `fold`, `flat`, `skip`. So a pack now names its own tiers and objective, judges its own options, and gives its own verdict. Prices moved out of `core/` into the packs that need them (costume, kitchen), which call the sourcing MCP server from their `judge`.

## Glossary
- **Pack**: a folder `packs/<id>/` that exports one `definePack({...})` as default.
- **Objective**: what the solver minimises for this pack, with a label and unit (cents for costume, simplification points for papercraft).
- **Verdict**: the pack's one-line answer about an assembled plan ("Ready in 6 evenings for 38.40", "Glues together · needs 3 sheets of A4").
- **Conformance suite**: the property tests every pack must pass, run by `npm run conformance -- <id>`.
- **Sub-plan**: an option in one pack whose cost and time come from solving a plan in another pack.

## Requirement 1: Shape
**User story:** As a pack author, I want one small interface, so that a new app is a day of work and not a fork.
1. A pack SHALL export `id`, `name`, `tiers`, `taxonomy`, `difficulty`, `objective`, `judge`, `verdict`, `theme`, `fixtures` and, optionally, `subPlans`.
2. `tiers` SHALL be a non-empty map from tier id to a label.
3. `taxonomy` SHALL be a non-empty list of categories, each with a unique `id`, a label, and 1 to 4 allowed tiers drawn from `tiers`.
4. `difficulty` SHALL define exactly 5 levels (1 to 5), each with a label and at least one example task.
5. `objective` SHALL give a label, a unit and a formatter for integer amounts.
6. `judge` SHALL turn one confirmed part plus the pack's settings into available options and excluded options, each excluded option with a reason.
7. `verdict` SHALL turn an assembled plan plus settings into `{ ok, headline, reasons }`.
8. `theme` SHALL name one layout from `bodyMap`, `timeline`, `grid` or `sheets`, plus colour tokens and copy strings.

## Requirement 2: Isolation
1. A pack SHALL NOT import from any other `packs/*` folder.
2. A pack SHALL NOT import from `core/` anything other than types, `definePack` and the vision adapter interface.
3. WHEN a pack is added THEN no file in `core/` SHALL need to change.

## Requirement 3: Conformance properties (run on every pack)
1. For any generated part list drawn from the pack's taxonomy, the engine SHALL produce a `Result` that satisfies engine-core Requirement 5 (1–8).
2. For every part of every fixture, `judge` SHALL return 2 to 4 options in total (available plus excluded), each with a tier allowed for its category, integer cost and minutes ≥ 0, and a skill between 1 and 5.
3. Every excluded option SHALL carry a non-empty reason.
4. Every option id SHALL be unique within its part.
5. Every `subPlans` reference SHALL name an existing pack and a plan id that exists in that pack.
6. Each fixture SHALL solve to a feasible plan whose verdict is `ok` at its stated settings, and to an infeasible result with at least one reason at 25% of its stated minutes.

## Requirement 4: Sub-plans
1. WHEN a pack declares `subPlans[categoryId] = { pack, planId }` THEN the engine SHALL offer an option for that category whose values come from solving `planId` in `pack`.
2. A sub-plan SHALL NOT itself contain sub-plan references.

## Requirement 5: Spatial contract (revision 3)
1. A pack SHALL declare its views (for example `front`, `side`) and its sides (for example `front`, `back`, `top`, `bottom`, `left`, `right`, or `on`, `under`, `inside`).
2. A category MAY declare placement defaults (side, copies, layer) used when the adapter cannot see them; they enter as `assumed` claims.
3. A pack MAY name its omit tier.
4. Conformance SHALL also check, for every fixture: the parts form one tree; every claim value is legal for the pack (views and sides); every part keeps at least one option that is not the omit tier after `judge` (no forced loss at the fixture's settings); mirror twins get the same option; steps are ordered parent before child.

## Requirement 6: Reconstruction contract (revision 4)
1. A pack SHALL supply a shape prior (form, depth ratio, axis rule) for every category, reading instructions for the AI reader, a target height from its settings, and `realise(option, solid)` that returns the solid as the option would build it, or nothing when the option leaves the part off.
2. A pack SHALL ship at least 8 reconstruction cases (a recorded reading plus what a correct reading contains).
3. Conformance SHALL run the reconstruct-core Requirement 4 laws on every case and fixture of the pack.
4. A pack SHALL NOT place solids itself. If the engine's placement is wrong for a domain, the pack changes its priors or proposes a change to reconstruct-core.

## Requirement 7: Materials contract (revision 5)
1. A pack SHALL declare its materials (id, name, search query, unit) and, for each way of making a part, a recipe that turns the part's solid into material quantities.
2. A pack MAY declare a batch factor from its settings (papercraft: class size).
3. Conformance SHALL check that every option of every fixture lists at least one material, that every quantity is positive, and that every material named in a recipe is declared.
