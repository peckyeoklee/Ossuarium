# Design: engine-core

## Pipeline (revision 4)
```
picture ─► readers (AI reader, pack reader, fixture/replay) ─► one Dissection each
        ─► fuse(readings) ─► one Dissection (claims carry source + confidence)
        ─► confirm (parts, view, parent, side, copies) ─► checkTree
        ─► reconstruct(dissection, pack.shapes, settings) ─► target Model3D
        ─► pack.judge(part, settings, ctx incl. its solid) ─► options + excluded
        ─► solver.frontier ─► pick(budget, hands-on minutes, skill) ─► Result
        ─► assemble ─► Plan + built Model3D (pack.realise per option) ─► pack.verdict
```
The stage design for readers, fusion and reconstruction is in `.kiro/specs/reconstruct-core/design.md`.
Revision 2: the first design priced options in `core/source.ts`. Papercraft has no prices, so pricing moved into the judge of the packs that need it. Core knows only integer cost, minutes and skill.

## Modules (`core/`)
| File | Responsibility |
| --- | --- |
| `types.ts` | `Skill`, `Part`, `Option`, `Judged`, `Constraints`, `Result`, `Plan`, `Verdict` |
| `pack.ts` | `Pack` interface + `definePack()` (see the pack-contract spec) |
| `vision.ts` | `VisionAdapter<I, A>`, the 15 s timeout wrapper, the `fixture` provider and the `seeded` flag |
| `solver.ts` | Exact Pareto-frontier DP: `frontier`, `pick`, `solve`, `budgetSweep`, `explain` |
| `engine.ts` | `createSession(pack)`: confirm gate, re-judges only changed parts, solve, assemble, verdict |
| `subplan.ts` | Resolves cross-pack options before `solve` |
| `assemble.ts` | Groups by tier, orders steps, computes totals and difficulty |

## Solver
- The `round8` prototype is not in this repo, so `core/solver.ts` is written fresh to the same design. It processes parts in order and keeps only non-dominated (cost, minutes) points, with back-pointers to rebuild the plan.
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
| Price missing (priced packs) | Option excluded and shown as "no price found" |
| Verdict not ok | Plan shown with the verdict's reasons; nothing is hidden |
| Sub-plan infeasible | Option excluded, with the sub-plan's reason |

## Testing
- `fast-check` properties for Requirement 5 (1–8), cross-checked against brute force for up to 6 parts. These come from the prototype's 9 properties and the mutation test that caught all 6 injected bugs.
- Also enable Kiro's spec Correctness (PBT) on this spec in the IDE. If it finds a real counterexample, open a bugfix spec from it.
- Example tests for the vision and judge adapters using fixtures.
