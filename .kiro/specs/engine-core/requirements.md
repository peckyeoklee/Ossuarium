# Requirements: engine-core

## Introduction
The engine turns one photo into one plan. It is shared by every app and never changes per app. Money is in cents, time in minutes, skill is 1–5. These requirements are written in EARS so Kiro's Correctness (property-based testing) feature can extract properties from them.

## Glossary
- **Part**: one component of the target (a wig, a cape, a sauce).
- **Option**: one way to get a part: `buy`, `own`, `modify` or `build`, with `cost`, `minutes`, `skill`.
- **Constraints**: `budget` (cents), `minutes`, `skill` (1–5).
- **Plan**: exactly one chosen option per part, with totals.
- **Frontier**: every plan for which no other plan is both cheaper and faster.

## Requirement 1: Dissect
**User story:** As a maker, I want the engine to list the parts in my photo, so that I don't have to work out what the thing is made of.
1. WHEN a photo is submitted THEN the engine SHALL return a list of parts, each with a category from the active pack's taxonomy and a confidence between 0 and 1.
2. WHEN a part's confidence is below 0.6 THEN the engine SHALL mark it `needsConfirmation`.
3. IF the vision step fails or times out after 15 seconds THEN the engine SHALL return an error that the UI can turn into "try again or pick a sample".
4. WHILE the app runs in seeded mode THEN the engine SHALL return the fixture's part list and SHALL flag the result `seeded`.

## Requirement 2: Confirm
**User story:** As a maker, I want to fix wrong parts before planning, so that the plan is about my actual target.
1. WHEN the user adds, removes or renames a part THEN the engine SHALL re-run Judge, Source and Solve only for the parts that changed.
2. The engine SHALL NOT solve while any part is still marked `needsConfirmation`.

## Requirement 3: Judge
**User story:** As a maker, I want each part to have realistic ways to get it, so that I can see my choices.
1. WHEN a part is judged THEN the engine SHALL return between 2 and 4 options for it, each with a tier, cost, minutes and skill.
2. Each option's `skill` SHALL be a level defined by the active pack's difficulty scale.
3. WHEN the user's inventory contains an item that matches a part THEN the engine SHALL include an `own` option with cost 0.

## Requirement 4: Source
1. WHEN an option has a price THEN the price SHALL carry a source name, a URL, a currency and a capture date.
2. IF no price is found THEN the option SHALL have `cost = null`, SHALL be shown as "no price found", and SHALL be excluded from solving.

## Requirement 5: Solve (properties)
**User story:** As a maker, I want the cheapest plan I can actually do, so that I can see what I can afford.
1. The solver SHALL choose exactly one option for every part.
2. The plan's total cost SHALL equal the sum of the chosen options' costs, and the total minutes SHALL equal the sum of their minutes.
3. WHEN a plan exists within budget, time and skill THEN the solver SHALL return one, with `feasible = true`, and its totals SHALL NOT exceed the budget or time.
4. The solver SHALL NOT choose an option whose skill is above the user's skill.
5. The returned feasible plan SHALL have the lowest cost of all feasible plans; on equal cost it SHALL have the fewest minutes.
6. IF no plan fits THEN the solver SHALL return `feasible = false`, the closest plan, and at least one "impossible because …" reason. It SHALL also return counter-offers from the frontier in a separate `suggestions` field.
7. WHEN the budget is raised THEN the minimum achievable minutes SHALL NOT increase, and a feasible problem SHALL stay feasible.
8. WHEN the time limit is raised THEN the cheapest cost SHALL NOT increase.
9. The solver SHALL solve 40 parts with 4 options each in under 50 ms in a desktop browser.

## Requirement 6: Explain
1. WHEN a plan is returned THEN the engine SHALL give, for each part, one sentence on why the chosen option won and why each other option lost (for example "needs skill 4", "total would be 14 h > 10 h").

## Requirement 7: Sub-plans across packs
**User story:** As a cosplayer, I want a part I can cook (fake blood) to be planned by the kitchen, so that the cost and time are real.
1. WHEN an option is a sub-plan reference to another pack THEN the engine SHALL solve the sub-plan first, with the same skill and the remaining time, and SHALL use its cost, minutes and maximum skill as the option's values.
2. IF the sub-plan is infeasible THEN the option SHALL be excluded, with the reason shown.
3. Sub-plans SHALL NOT nest more than one level deep.

## Requirement 8: Assemble
1. WHEN a plan is assembled THEN it SHALL include parts grouped by tier, ordered steps, total cost with currency, total minutes, overall difficulty (the maximum skill used), and the source list.
2. The assembled plan SHALL be exportable as JSON and as a printable page.
