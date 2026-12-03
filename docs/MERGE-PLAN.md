# Merge plan: four branches into main

Written from `git ls-tree`, `git diff --shortstat`, `git grep` and `git show` on the four remote branches. Nothing in this plan was executed. Every claim about a build, test or merge outcome is marked "not run". Numbers are copied from git output.

## Rules this plan keeps

- The product has no time dimension. No minutes, no hands-on time, no deadline or time-limit constraint in the engine, packs or apps. `maxMakes` stays: it is a count cap on `recipe` selections.
- The engine decides per part: best objective within the user's skill, ties go to lower skill, then lower option id. No Pareto, no frontier.
- After each pack lands, `git diff --stat core/` against the step before it must print nothing.
- Project dates (the hackathon freeze and deadline in `.kiro/specs/skeleton/tasks.md`) are not product features and stay.

## 1. The four branches

| Branch | Commit | What it holds | Size (git) |
| --- | --- | --- | --- |
| `origin/main` | d43bb0e | `LICENSE` only (one file in `git ls-tree -r`) | `git diff --shortstat origin/main ddc4d42`: 34 files, 821 insertions |
| `origin/skeleton` | ddc4d42 | Docs and specs only: `.kiro/` specs, steering, hooks, POWER, HOOKS, `docs/HONESTY.md`, `docs/START-HERE.md`, CI workflows, `scripts/conformance.mjs`, `package.json`, tsconfig, eslint and vitest config, empty `core/ packs/ apps/ evals/ fixtures/ mcp/sourcing/` placeholders | same 34 files as above |
| `origin/skeleton-papercraft` | 926bc7d | The old engine (`core/`), conformance suite, hero mesh viewer, papercraft pack and app, reconstruct eval harness, demo screens, old `.kiro` specs | vs ddc4d42: 195 files changed, 15134 insertions, 634 deletions |
| `origin/closet-necromancer` | 78daee9 | Everything on papercraft, plus costume pack, costume app, sourcing MCP, AI reader, costume evals | vs ddc4d42: 307 files changed, 21664 insertions, 634 deletions. vs papercraft: 122 files changed, 6540 insertions, 10 deletions |

`closet-necromancer` is `skeleton-papercraft` plus one commit (78daee9). Merge base of the two is 926bc7d. Merge base of main and skeleton is d43bb0e. So there are two real lines: skeleton (docs), and papercraft then closet (code).

## 2. What each code branch contains

### skeleton-papercraft (and everything inherited by closet-necromancer)

| Piece | Where | Notes (sizes from `git ls-tree -l`) |
| --- | --- | --- |
| Engine core | `core/{types,pack,engine,assemble,vision,solver,subplan}.ts` | `solver.ts` 8562 bytes, `engine.ts` 7534 bytes. Built around minutes and a Pareto frontier. |
| Conformance suite | `core/conformance/{laws,suite,generators,imports}.ts`, `__fixtures__/example-pack.ts` | `laws.ts` 8615 bytes. Laws assert Pareto and minutes. `imports.ts` (core imports no UI or SDK) is reusable as is. |
| Hero 3D mesh viewer | `apps/hero/{mesh.ts,MeshView.tsx,ExplainPanel.tsx,hero.css}` and tests | `mesh.ts` 7092 bytes, `mesh.test.ts` 5470 bytes. Best piece to keep. `FrontierChart.tsx` (3810 bytes) is frontier UI and goes. |
| Papercraft pack | `packs/papercraft/` (23 files at top level plus `nets/`, `geometry/`, `fixtures/`, `scripts/`) | `model.ts` 12139 bytes, `geometry/index.ts` 12148 bytes, `preview.ts` 9266 bytes, `adapter.ts` 8278 bytes. Net unfolding, SVG print layout and checks are the richest domain code. |
| Papercraft app | `apps/papercraft/src/` (App, flow, solve, 6 screens) | `Plan.tsx` 8183 bytes. Plan and Print screens carry time wording. |
| Reconstruct eval harness | `evals/reconstruct/` (16 cases, criteria, render, pipeline, run, report, baseline) | `criteria.ts` 18501 bytes, `BASELINE.md` 44706 bytes. A committed baseline exists, but I did not re-run it: not run. |
| Demo screens | `docs/demo/`, `scripts/screens.mjs` | 16 screen files under `docs/demo/screens`. |
| Old specs | 32 files under `.kiro/` | Conflict with the skeleton specs; do not take. |

### closet-necromancer extras (78daee9)

| Piece | Where | Notes |
| --- | --- | --- |
| Costume pack | `packs/costume/` (12 files) | `recipes.ts` 8495 bytes, `catalogue.ts` 4586 bytes, `judge.ts` 5677 bytes, `pack.test.ts` 6928 bytes. |
| Costume app | `apps/closet-necromancer/` (src, chat, server) | `chat/intent.ts`, `PlanCard.tsx`, `budget.ts`, `shopping.ts`, `server/{finder,reader}.ts`. |
| Sourcing MCP | `mcp/sourcing/{server,find,shopify,openrouter}.ts`, `sourcing.test.ts`, `fixtures/search-top-hat.json` | `shopify.ts` 4639 bytes, `server.ts` 4603 bytes, fixture 17578 bytes. |
| Reader module | `core/readers/ai.ts` and `ai.test.ts` | `ai.ts` 8975 bytes. Injected reader. Check it reads no key inside `core/`: not run. |
| Eval harness (costume) | `evals/costume/` with recordings for three models and 15 photos | Recorded outputs are "replayed" data. |

## 3. Conflicts with the skeleton spec

Source: the KEEP/REWRITE/DELETE table in `.kiro/specs/skeleton/design.md`.

| Area | Conflict | Action |
| --- | --- | --- |
| `core/types.ts`, `pack.ts` | `minutes` fields, `Constraints.minutes`, `FrontierPoint`, `tiers`, `taxonomy`, `difficulty`, `judge` | REWRITE to the contract table |
| `core/engine.ts`, `assemble.ts` | frontier and `pick`; minutes totals | REWRITE: per-part decision rule, shopping list, `sharedSavings` |
| `core/solver.ts`, `subplan.ts`, tests, `solver.perf.test.ts` | Pareto solver, sub-plan, 50 ms target | DELETE |
| `core/conformance/laws.ts`, `suite.ts`, `generators.ts` | Pareto and minutes laws | REWRITE to rules a to k, `maxMakes`, model laws |
| `core/vision.ts` | not an injected reader | REWRITE into reader plus replay |
| `apps/hero/FrontierChart.tsx` | frontier | DELETE; `maxMakes` slider replaces it |
| `apps/hero/{mesh,MeshView,ExplainPanel}` | none | KEEP (app level) |
| `packs/papercraft/judge.ts`, `difficulty.ts`, `taxonomy.ts`, `verdict.ts`, `fixtures/` | old pack contract, minutes in judge and verdict | REWRITE to `options(part, ctx)`, `skillScale`, `shapes`, `samples` |
| `packs/costume/judge.ts`, `recipes.ts`, `types.ts`, `verdict.ts`, `fixtures.ts`, `difficulty.ts` | `OWN_MINUTES`, `way.minutes`, `daysLeft`, `hoursPerDay`, tiers | REWRITE; drop all time fields |
| `apps/closet-necromancer/src/budget.ts` and its tests | budget plan "within the budget and the time limit" | DELETE or REWRITE to cost and `maxMakes` only |
| `package.json`, `scripts/conformance.mjs` | branch versions replace skeleton's `typecheck`, `lint`, `conformance`, `check` scripts | KEEP the skeleton versions; add only app scripts and dependencies |
| `.kiro/` on code branches | 32 old spec files | Do not take |
| Price evidence | costume `Found` has `capturedAt`; papercraft prices unchecked against rule (h) | REWRITE to the evidence rules; not run |

## 4. Time leftovers on the other branches

Found with `git grep` on each branch. Counts are matching lines per file, read from output (case-insensitive match on minutes, deadline, time budget, Pareto, frontier, hands-on, duration; so some hits are Pareto or frontier, not time).

### origin/skeleton-papercraft

- Engine: `core/types.ts` (11), `core/solver.ts` (37), `core/solver.test.ts` (19), `core/solver.perf.test.ts` (3), `core/subplan.ts` (2), `core/subplan.test.ts` (12), `core/engine.ts` (6), `core/engine.test.ts` (28), `core/assemble.ts` (4), `core/pack.ts` (1), `core/pack.test.ts` (1), `core/vision.test.ts` (1).
- Conformance: `core/conformance/laws.ts` (40), `suite.ts` (8), `generators.ts` (7), `__fixtures__/example-pack.ts` (3), `imports.test.ts` (1).
- Papercraft pack: `judge.ts` (7), `judge.test.ts` (8), `verdict.ts` (1), `verdict.test.ts` (3), `fixtures/index.ts` (5), `index.test.ts` (2), `scripts/plan.ts` (10).
- Papercraft app: `screens/Plan.tsx` (13), `screens/Print.tsx` (3), `flow.ts` (3), `flow.test.ts` (3), `solve.ts` (2), `preview.test.ts` (9), `lesson.test.ts` (6), `styles.css` (1).
- Hero: `apps/hero/FrontierChart.tsx` (12).
- Eval and docs: `evals/reconstruct/types.ts` (1), `evals/reconstruct/pipeline.ts` (1), `docs/kiro-specs-README.md` (1).

### origin/closet-necromancer

All of the papercraft list above, plus:

- Costume pack: `packs/costume/recipes.ts` (21), `judge.ts` (4), `verdict.ts` (3), `types.ts` (1), `fixtures.ts` (1).
- Costume app: `apps/closet-necromancer/src/budget.ts` (4), `budget.test.ts` (13), `solve.ts` (5), `shopping.ts` (6), `shopping.test.ts` (2), `chat/PlanCard.tsx` (7).
- Deadline check: `CostumeSettings` in `packs/costume/types.ts` holds `daysLeft` and `hoursPerDay`. `budget.test.ts` computes `daysLeft * hoursPerDay * 60` as a time limit and has a test "never offers a budget whose only plans run past the time limit". `chat/intent.ts` parses "2 hours a night" (`hearHours`), `chat/Chat.tsx` asks for hours, and `chat/PlanCard.tsx` prints "hours hands-on in total" and "Try a later date or more hours".
- `core/types.ts` on this branch has `minutes` in `Constraints`, options, steps and totals.
- Sourcing MCP: `mcp/sourcing/{server,find}.ts` and `sourcing.test.ts` (1 each). I did not open these matches; they may be capture time or cache wording, which is allowed: not run.

## 5. Ordered merge plan

Work on one integration branch cut from `origin/skeleton` (ddc4d42), and fast-forward main only when a step is green. Main holds only `LICENSE`, so main takes ddc4d42 as step 0. Another worker owns the `skeleton-engine` branch and `core/`, `packs/`, `apps/`, `scripts/`; step 1 is that work.

Rollback for every step: `git reset --hard <sha before the step>` on the integration branch only (never on main until the step is green), or drop the step's branch.

| Step | Source | Files taken | Files rewritten | Green check before moving on | Rollback |
| --- | --- | --- | --- | --- | --- |
| 0. Docs baseline | `origin/skeleton` + `skeleton-merge-plan` (time scrub, this file) | all of ddc4d42, `docs/MERGE-PLAN.md` | none | `npm run typecheck` (not run) | revert to d43bb0e |
| 1. Skeleton core, no time | `skeleton-engine` branch by the other worker; reference code from `origin/skeleton-papercraft` | from papercraft: `core/conformance/imports.ts`, `imports.test.ts`, `core/assemble.ts` step ordering and `Joint`, `core/vision.ts` timeout wrapper and seeded label, session shape in `core/engine.ts` | `core/types.ts`, `pack.ts`, `engine.ts`, `assemble.ts`, `vision.ts`, `model.ts` (at most 120 lines), conformance `laws.ts`, `suite.ts`, `generators.ts` and the example pack | `npm run typecheck`, `npm test`, `npm run conformance` (all not run). Also `git grep -niE "minutes|deadline|pareto|frontier" core/` returns nothing (not run). | `git reset --hard` to step 0 |
| 2. Deliberate break | same | one pack with a broken rule, then the fix | the example pack only | `npm run conformance` goes red on the broken pack and green after the fix (not run) | drop the commit |
| 3. Hero viewer | `origin/skeleton-papercraft` | `apps/hero/{mesh.ts,mesh.test.ts,MeshView.tsx,ExplainPanel.tsx,hero.css,imports.test.ts}` | `mesh.ts` inputs to the new `model.ts` solids if they differ | `npm run typecheck`, `npm test` (not run) | `git reset --hard` to step 2 |
| 4. Papercraft as pack #1 | `origin/skeleton-papercraft` | `packs/papercraft/{geometry,nets,model.ts,layout.ts,placement.ts,preview.ts,svg.ts,checks.ts,theme.ts,privacy.test.ts}` and `apps/papercraft/src/*` | `adapter.ts`, `pack.ts`, `judge.ts` into `options(part, ctx)`; `verdict.ts`, `difficulty.ts`, `taxonomy.ts`, `fixtures/` into `skillScale` and `samples`; `Plan.tsx`, `Print.tsx`, `flow.ts`, `solve.ts` drop time and add the `maxMakes` slider; `scripts/plan.ts` | `npm run typecheck`, `npm test`, `npm run conformance -- papercraft`; proof: `git diff --stat <step 3 sha> -- core/` prints nothing (all not run) | `git reset --hard` to step 3 |
| 5. Reconstruct evals | `origin/skeleton-papercraft` | `evals/reconstruct/` (cases, criteria, render, run, report) | `types.ts`, `pipeline.ts` (time hits). `BASELINE.md` numbers are old and tied to the old engine: regenerate or label "not run" | `npm run typecheck` (not run). Eval numbers only from a fresh committed run. | drop the commit |
| 6. Reader module | `origin/closet-necromancer` | `core/readers/ai.ts`, `ai.test.ts` | check it takes the reader function as an argument and reads no key; key read only in a server proxy | `npm run typecheck`, `npm test` (not run). `git diff --stat core/` shows only `core/readers/`; this is an engine addition, so it needs its own approval and is not a pack step. | `git reset --hard` to step 5 |
| 7. Costume as pack #2 | `origin/closet-necromancer` | `packs/costume/{catalogue,recipes,reading,theme,index,pack.test}.ts`, `apps/closet-necromancer/` | `judge.ts`, `types.ts`, `verdict.ts`, `fixtures.ts`, `taxonomy.ts`, `difficulty.ts` to the new contract; remove `daysLeft`, `hoursPerDay`, `OWN_MINUTES`, `way.minutes`; delete `budget.ts` and `budget.test.ts` time logic or reduce to cost and `maxMakes`; `PlanCard.tsx`, `Chat.tsx`, `intent.ts` (`hearHours`) | `npm run typecheck`, `npm test`, `npm run conformance -- costume`; proof: `git diff --stat <step 6 sha> -- core/` prints nothing (all not run) | `git reset --hard` to step 6 |
| 8. Sourcing MCP | `origin/closet-necromancer` | `mcp/sourcing/{server,find,shopify,openrouter}.ts`, `sourcing.test.ts`, `fixtures/search-top-hat.json` | `find.ts` output to the listing kinds (`live`, `seeded`, search link) with capture time and source; add the server to `.kiro/settings/mcp.json` in this same commit | `npm run typecheck`, `npm test` (not run); `git diff --stat core/` prints nothing (not run) | `git reset --hard` to step 7, remove the `mcp.json` entry |
| 9. Costume evals | `origin/closet-necromancer` | `evals/costume/` photos and recordings, labelled "replayed" | `run.ts` to the injected reader | `npm run typecheck` (not run) | drop the commit |
| 10. Land on main | integration branch | none new | none | `npm run check` and `npm run conformance` over both packs (not run); `git diff --stat <step 3 sha> -- core/` unchanged by steps 4 to 9 except step 6 (not run) | do not move main; main stays at the last green commit |

## 6. Proof the engine is generic

For steps 4, 7 and 8: record `git diff --stat core/` between the commit before and the commit after each pack. An empty result is the proof. Step 6 is the one allowed `core/` change and must be reviewed on its own. The red-then-green conformance run in step 2 is the second half of the proof. Neither has been run.

## 7. Risks

- Step 1 is owned by another worker. This plan assumes its core lands on `skeleton-engine` first; I did not read that branch.
- Both pack apps inherit price and verdict text from the old engine. Rule (h) (price has source and date) may fail on seeded costume catalogue entries: not run.
- `package-lock.json` exists on both code branches and not on skeleton. Take it from `closet-necromancer` and regenerate after step 7: not run.
