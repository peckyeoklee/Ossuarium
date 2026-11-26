# Requirements: engine-core

## Introduction
The engine turns one input (a photo, an upload or a drawing) into one plan. It is shared by every app and never changes per app. Cost is an integer in the pack's objective unit (cents for costume and kitchen, simplification points for papercraft), time is in minutes, skill is 1–5. These requirements are written in EARS so Kiro's Correctness (property-based testing) feature can extract properties from them.

## Glossary
- **Part**: one component of the target (a wig, a cape, a sauce).
- **Option**: one way to get a part, in one of the pack's tiers (`buy`, `own`, `modify`, `build` for costume; `fold`, `flat`, `skip` for papercraft), with `cost`, `minutes`, `skill`.
- **Constraints**: `budget` (objective units), `minutes`, `skill` (1–5).
- **Verdict**: the pack's one-line answer about the assembled plan.
- **Plan**: exactly one chosen option per part, with totals.
- **Frontier**: every plan for which no other plan is both cheaper and faster.

## Requirement 1: Dissect
**User story:** As a maker, I want the engine to list the parts in my photo, so that I don't have to work out what the thing is made of.
1. WHEN an input is submitted THEN the pack's vision adapter SHALL return a list of parts, each with a category from the active pack's taxonomy and a confidence between 0 and 1.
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

## Requirement 4: Source (priced packs only)
Prices are fetched by a pack's `judge` through the `sourcing` MCP server, not by `core/`. Packs whose objective is money SHALL meet these:
1. WHEN an option has a price THEN the price SHALL carry a source name, a URL, a currency and a capture date.
2. IF no price is found THEN the option SHALL be returned as excluded with the reason "no price found", and SHALL NOT be solved over.

## Requirement 5: Solve (properties)
**User story:** As a maker, I want the lowest-cost plan I can actually do (cheapest for costume, closest to the drawing for papercraft), so that I can see my best option.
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
1. WHEN a plan is assembled THEN it SHALL include parts grouped by tier, ordered steps (taxonomy order), total cost formatted by the pack's objective, total minutes, overall difficulty (the maximum skill used), the excluded options with reasons, and the `seeded` flag.
2. The assembled plan SHALL be exportable as JSON and as a printable page.

## Requirement 9: Verdict
**User story:** As a planner, I want one line that tells me whether the plan works for my kind of project, so that I don't have to read the whole plan.
1. WHEN a plan is assembled THEN the engine SHALL call the pack's `verdict` and return `{ ok, headline, reasons }` with the plan.
2. IF `ok` is false THEN `reasons` SHALL be non-empty.
3. IF the solver result is infeasible THEN the engine SHALL NOT call `verdict`, and SHALL return the solver's reasons.

## Requirement 10: Spatial reading (revision 3)
**User story:** As a maker, I want the engine to know how the parts of my picture fit together (what sits on what, which side, how many), so that the plan builds the thing I drew and not a pile of loose parts.

A review panel of three 2D→3D modellers found that every reconstruction failure traced to one gap: a dissection was a bag of independent parts. A figure is a tree of parts inside a view. Costume (a cape behind the shoulders, two gloves), kitchen (sauce on the base, 12 cookies) and papercraft (horns on the head, a tail at the back) all need the same facts, so they belong in the engine.

1. A dissection SHALL carry a frame (the view the input was drawn or taken from) and, for each part, a placement: its region in the input (0..1, with the long-axis angle), its parent part (or none for the root), the side of the parent it sits on, its layer, and how many copies it stands for (with mirroring).
2. Each inferred fact (view, parent, side, copies) SHALL be a claim with a value, a source (`seen` in the input, `stated` by the user, or `assumed` from the pack's default) and a confidence. WHEN any claim's confidence is below 0.6 THEN the part SHALL be marked `needsConfirmation`.
3. The engine SHALL reject a dissection whose parents do not form one tree (exactly one root, every parent exists, no cycles), naming the offending part.
4. The confirm step SHALL let the user change a part's parent, side and copies, and the frame's view, setting each changed claim's source to `stated`.
5. `judge` SHALL receive the frame, the part's parent and its children, so a pack can size and place a part relative to the whole input and to its parent.
6. Parts that are mirror twins SHALL be solved as one decision, so both get the same option. A part standing for N copies SHALL count its cost and minutes N times.
7. Assembled steps SHALL be ordered parent before child, and the plan SHALL list each child-to-parent joint.
8. A pack MAY name an omit tier (for example `skip`). The plan SHALL list every part that ended in the omit tier, marked `forced` when every other option was excluded. A verdict SHALL NOT be `ok` while a part is `forced`.
