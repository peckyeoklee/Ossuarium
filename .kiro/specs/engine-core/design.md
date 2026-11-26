# Design: engine-core

## Pipeline
```
photo ─► vision.dissect(photo, pack.taxonomy) ─► Part[] (+confidence)
       ─► UI confirm (chips) ─► judge(parts, pack.difficulty, inventory) ─► Option[] per part
       ─► source(options, pack.sources) via MCP `sourcing` ─► priced options
       ─► solver.solve(parts, constraints) ─► Result
       ─► assemble(result, pack.theme) ─► Plan view / JSON
```

## Modules (`core/`)
| File | Responsibility |
| --- | --- |
| `types.ts` | `Tier`, `Option`, `Part`, `Constraints`, `Plan`, `Result`, `PricedOption` |
| `pack.ts` | `Pack` interface + `definePack()` (see the pack-contract spec) |
| `vision.ts` | `dissect(image, taxonomy): Promise<DissectedPart[]>`; providers: `model` and `fixture` |
| `judge.ts` | Builds 2–4 options per part. A model proposes the options; the pack's difficulty scale clamps skill; inventory adds `own` |
| `source.ts` | Calls the MCP tool `sourcing.price(query, pack.sources)`; never invents prices |
| `solver.ts` | Exact Pareto-frontier DP (from the prototype): `paretoFrontier`, `solve`, `budgetSweep`, `frontierPlans`, `explain` |
| `subplan.ts` | Resolves cross-pack options before `solve` |
| `assemble.ts` | Groups by tier, orders steps, computes totals and difficulty |

## Solver
- Uses the state from the prototype (`round8/solver/solver.ts`). It processes parts in order and keeps only non-dominated (cost, minutes) points, with back-pointers to rebuild the plan.
- `solve`: the cheapest frontier point with minutes ≤ T, after filtering options by skill.
- `budgetSweep(maxBudget, steps)`: the fastest plan within each budget step. This drives the slider.
- Measured on the prototype: 40 parts × 4 options at about 2–9 ms median (tradeoff data max 14 ms) on a sandbox Xeon. A browser target of under 50 ms leaves room for slower devices.

## UI contract for the hero screen
- **Frontier chart:** cost on the x axis, hours on the y axis, a dot for each frontier plan, the current plan highlighted.
- **Budget slider:** calls `budgetSweep` once, then moves along it. At least 3 parts must visibly change tier across the slider's range on the demo fixtures.
- **Tap a part:** shows the `explain` lines.

## Errors
| Case | Behaviour |
| --- | --- |
| Vision timeout or error | Offer "retry" or "use a sample photo" |
| Part with no usable option at this skill | Infeasible, with reason "no option for <part> at skill N" |
| Price missing | Option excluded and shown as "no price found" |
| Sub-plan infeasible | Option excluded, with the sub-plan's reason |

## Testing
- `fast-check` properties for Requirement 5 (1–8), cross-checked against brute force for up to 6 parts. These come from the prototype's 9 properties and the mutation test that caught all 6 injected bugs.
- Also enable Kiro's spec Correctness (PBT) on this spec in the IDE. If it finds a real counterexample, open a bugfix spec from it.
- Example tests for the vision and judge adapters using fixtures.
