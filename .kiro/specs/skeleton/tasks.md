# Tasks: skeleton

A box is ticked only when its named verifying test ran green in the session that changed the code. Pipeline: Read → Confirm → Model → Enumerate → Decide → Assemble → Instruct → Verdict. Deadline Fri 4 Dec 2026 2:00 pm Pacific. "code exists on code branch 1, unverified" means the file is on that branch and not on this one.

## 1 Gate
- [ ] T-1.1 Run `baseline.yml` on code branch 1 and code branch 2 and record pass or fail per step. _Requirements: R11.1_
  - Test: the `$GITHUB_STEP_SUMMARY` of the run. Status: not run.
- [ ] T-1.2 Merge both code branches into main with a green baseline. _Requirements: R11.1_
  - Test: `npm run typecheck`, `npm test`, `npm run conformance` on main. Status: not run; code on code branch 1 and code branch 2.

## 2 Pack contract, decision rule, model, evidence
- [x] T-2.1 Rewrite `core/types.ts` and `core/pack.ts` to the contract table (KEEP/REWRITE/DELETE in design.md). _Requirements: R8.1, R8.2, R8.3, R8.4, R8.7, R8.8_
  - Test: `definepack-requires-fields`, `definepack-optional-defaults`, `definepack-recipes-required-for-recipe`, `definepack-names-field`, `subplans-field-typed`, `objective-default-and-override` in core/pack.test.ts. Status: green in the Instruct session (`npm run check`); `core/types.ts` gained the Manual types and `core/pack.ts` the optional `instruct` hook.
- [x] T-2.2 Money and validation: integer cents, RangeError naming the field. _Requirements: R9.1, R9.3_
  - Test: `money-is-integer-cents`, `validation-rangeerror-names-field` in core/rules.test.ts. Status: Re-run green on 4 Dec in the docs session (3B): every named test passed in `npx vitest run core mcp --reporter=verbose` (132 passed, 1 skipped: the conformance file without a PACK) and in `npm run check`.
- [x] T-2.3 Price evidence check in `definePack` and a conformance law, plus the `cost` equals `price.cents` pairing check. _Requirements: R9.2, R9.4, R10.1_
  - Test: `rule-h-price-has-evidence`, `evidence-labels-and-no-estimates` in core/rules.test.ts, `option-cost-matches-price` in core/pack.test.ts. Status: Re-run green on 4 Dec in the docs session (3B): every named test passed in `npx vitest run core mcp --reporter=verbose` (132 passed, 1 skipped: the conformance file without a PACK) and in `npm run check`.
- [x] T-2.4 Reader interface, replay label and default reader (rewrite `core/vision.ts`). _Requirements: R1.1, R1.2, R1.3, R1.4, R1.5_
  - Test: `read-returns-parts`, `read-failure-is-error`, `replay-is-labelled`, `default-reader-confirms-all` in core/read.test.ts; `core-has-no-sdk-import`. Status: Re-run green on 4 Dec in the docs session (3B): every named test passed in `npx vitest run core mcp --reporter=verbose` (132 passed, 1 skipped: the conformance file without a PACK) and in `npm run check`.
- [x] T-2.5 Confirm: needsConfirm below 0.6, edits replan. _Requirements: R2.1, R2.2_
  - Test: `rule-a-needs-confirm-below-0.6` in core/rules.test.ts; `confirm-edits-replan` in core/engine.test.ts. Status: Re-run green on 4 Dec in the docs session (3B): every named test passed in `npx vitest run core mcp --reporter=verbose` (132 passed, 1 skipped: the conformance file without a PACK) and in `npm run check`.
- [x] T-2.6 Write `core/model.ts` (at most 120 lines) with the tree check. _Requirements: R2.3, R3.1, R3.2, R3.3, R3.4, R3.5, R3.6_
  - Test: `tree-check-names-part`, `model-one-solid-per-copy`, `model-uses-realise`, `model-failure-still-prices`, `shape-null-has-no-solid`, `recipe-quantity-from-solid`, `model-is-deterministic` in core/model.test.ts. Status: Re-run green on 4 Dec in the docs session (3B): every named test passed in `npx vitest run core mcp --reporter=verbose` (132 passed, 1 skipped: the conformance file without a PACK) and in `npm run check`.
- [x] T-2.7 Enumerate: `options(part, ctx)`, `ctx.price`, default judge. _Requirements: R4.1, R4.2, R4.3_
  - Test: `enumerate-calls-options`, `default-judge-hides-and-excludes` in core/engine.test.ts; `pack-never-fetches`. Status: Re-run green on 4 Dec in the docs session (3B): every named test passed in `npx vitest run core mcp --reporter=verbose` (132 passed, 1 skipped: the conformance file without a PACK) and in `npm run check`.
- [x] T-2.8 Decide, rule (b) and (c): empty plan, cheapest per part with deterministic ties (`core/decide.ts`). _Requirements: R5.1, R5.2, R7.2_
  - Test: `rule-b-empty-plan`, `rule-c-cheapest-then-skill-then-id`. Status: Re-run green on 4 Dec in the docs session (3B): every named test passed in `npx vitest run core mcp --reporter=verbose` (132 passed, 1 skipped: the conformance file without a PACK) and in `npm run check`.
- [x] T-2.9 Decide, rules (d), (e), (f): skill hiding, blocked, own. _Requirements: R5.3, R5.4, R5.5_
  - Test: `rule-d-skill-excluded-with-reason`, `rule-e-blocked-part-continues`, `rule-f-own-only-when-declared`. Status: Re-run green on 4 Dec in the docs session (3B): every named test passed in `npx vitest run core mcp --reporter=verbose` (132 passed, 1 skipped: the conformance file without a PACK) and in `npm run check`.
- [x] T-2.10 Decide, rule (g): null cost and unpriced totals. _Requirements: R5.6_
  - Test: `rule-g-null-cost-unpriced`. Status: Re-run green on 4 Dec in the docs session (3B): every named test passed in `npx vitest run core mcp --reporter=verbose` (132 passed, 1 skipped: the conformance file without a PACK) and in `npm run check`.
- [x] T-2.11 Decide, rules (j) and (k): budget 0 and overage ranking. _Requirements: R5.7, R5.8_
  - Test: `rule-j-zero-budget-free-only`, `rule-k-overage-and-ranking`. Status: Re-run green on 4 Dec in the docs session (3B): every named test passed in `npx vitest run core mcp --reporter=verbose` (132 passed, 1 skipped: the conformance file without a PACK) and in `npm run check`.
- [x] T-2.12 Decide, maxMakes pass with a visible default of unlimited. _Requirements: R5.9, R5.10_
  - Test: `rule-maxmakes-limits-recipes`, `maxmakes-default-unlimited`. Status: Re-run green on 4 Dec in the docs session (3B): every named test passed in `npx vitest run core mcp --reporter=verbose` (132 passed, 1 skipped: the conformance file without a PACK) and in `npm run check`.
- [x] T-2.13 Assemble: shopping list, shared materials, `sharedSavings`, default search links, `covers`. _Requirements: R6.1, R6.2, R6.3, R6.4_
  - Test: `assemble-has-list-totals-links`, `rule-i-shared-material-counted-once`, `default-links-are-search-only`, `covers-counted-once`. Status: green in the Instruct session (`npm run check`); `assemble()` now returns `Omit<Plan, "verdict" | "manual">`.
- [x] T-2.14 Verdict call after Assemble and Instruct. _Requirements: R7.1_
  - Test: `verdict-called-on-plan` in core/engine.test.ts, `plan-has-manual` in core/instruct.test.ts. Status: green in the Instruct session (`npm run check`); `session.plan()` runs Assemble → Instruct → Verdict.
- [x] T-2.15 Delete `core/solver.ts`, `core/subplan.ts`, their tests and `apps/hero/FrontierChart.tsx`. _Requirements: R5.2_
  - Test: `npm run typecheck` has no reference to the deleted files. Status: Re-run green on 4 Dec in the docs session (3B): `core/solver.ts`, `core/subplan.ts` and `apps/hero/` are gone (`ls` finds none) and `npm run typecheck` exits 0.
- [x] T-2.16 Sourcing evidence test on `mcp/sourcing`, and trim to `find_listings`, seeded catalogue and search links. _Requirements: R10.2_
  - Test: `sourcing-evidence` in mcp/sourcing/sourcing.test.ts. Status: Re-run green on 4 Dec in the docs session (3B): `npx vitest run mcp/sourcing` 8 passed, including `sourcing-evidence`; the server lists only `find_listings` (checked over stdio with `tools/list`).

## 3 Conformance
- [ ] T-3.1 Rewrite `core/conformance/laws.ts`, `suite.ts`, `generators.ts` and the example pack for rules a to k and maxMakes. _Requirements: R5.1, R5.2, R5.3, R5.4, R5.5, R5.6, R5.7, R5.8, R5.9_
  - Test: `npm run conformance -- example` runs every rule law. Status: green in the Instruct session (`npm run conformance`, example, costume and papercraft); the manual laws were added (task 5). Re-run green on 4 Dec in the library-site session after the example pack gained an `instruct` hook, a `pole` category and the `birdhouse-pole` sample (`npm run conformance` example, costume, papercraft: 28 tests each). Left unticked: `core/conformance/generators.ts` does not exist (the manual laws build their fast-check cases in `laws.ts`).
- [x] T-3.2 Model laws: touches parent, no centre inside, height, mirror, invariance. _Requirements: R3.7, R3.8, R3.9_
  - Test: `law-touches-parent-no-centre-inside`, `law-height-and-mirror`, `law-translation-scale-invariance`. Status: Re-run green on 4 Dec in the docs session (3B): the three laws are green in `npm run conformance` for example, costume and papercraft (28 tests each, `docs/proof/conformance-4dec.txt`).
- [x] T-3.3 Keep and extend the pack import rule test. _Requirements: R8.5_
  - Test: `pack-import-rule` in core/conformance/imports.test.ts. Status: Re-run green on 4 Dec in the docs session (3B): every named test passed in `npx vitest run core mcp --reporter=verbose` (132 passed, 1 skipped: the conformance file without a PACK) and in `npm run check`.
- [x] T-3.4 Genericity proof: add a second pack, `git diff --stat core/` is empty, conformance is red on a broken pack and green when fixed. _Requirements: R8.6_
  - Test: manual, the `genericity-proof` checklist in docs/HONESTY.md. Status: Re-run green on 4 Dec in the docs session (3B): `git diff --stat 0d658ab~1 0d658ab -- core/` is empty (the commit that built both apps and the library page); `core/conformance/laws.test.ts` "laws catch a broken pack" (red on broken packs, green on example) passed in `npm run check`; the earlier red-then-green run is `docs/proof/papercraft-red-green.txt`.

## 4 Docs, scripts, release
- [ ] T-4.1 Add npm scripts for every hook: `laws` (`vitest run core`), `conformance -- <id>`, `evidence`, `spec-sync`, with `check` and `typecheck` kept. _Requirements: R10.3_
  - Test: each hook command in `.kiro/hooks/skeleton.json` runs through an npm script. Status: `check`, `typecheck`, `conformance` exist; the rest not started.
- [ ] T-4.2 README and docs claim only numbers from committed output. _Requirements: R10.3_
  - Test: `npm run evidence` scan. Status: not started.
- [ ] T-4.3 Feature freeze Fri 4 Dec 2026 6:00 am Pacific. Cut `covers` and `shape: null` first if either is red. _Requirements: R6.4, R3.4_
  - Test: `npm run check` and `npm run conformance` green at the freeze. Status: not started.
- [ ] T-4.4 Tagged commit after the freeze. _Requirements: R11.2_
  - Test: `git tag --points-at HEAD` shows the tag. Status: not started.
- [ ] T-4.5 Test a fresh clone with the README commands. _Requirements: R11.2_
  - Test: a clean clone runs the README commands to green. Status: not started.
- [ ] T-4.6 Stretch: implement `subPlans` resolution. _Requirements: R8.7_
  - Test: `subplans-field-typed` stays green, plus a new test if built. Status: stretch, not started.

## 5 Instruct
Requirement R12; the tasks are in `.kiro/specs/instruct/tasks.md` (I-1 to I-7).
- [x] T-5.1 Add the Instruct step (`core/instruct.ts`), the optional `instruct` pack hook and the six manual laws plus the hook law. _Requirements: R12_
  - Test: the tests named in `.kiro/specs/instruct/tasks.md` I-1 to I-6. Status: green in the Instruct session (`npm run check`, `npm run lint`, `npm run conformance`).
- [x] T-5.2 Packs word their own steps with `instruct` (costume, papercraft). _Requirements: R12_
  - Test: `manual-instruct-hook-has-text` via `npm run conformance -- <id>`. Status: costume done (`packs/costume/instruct.ts`, `npm run conformance -- costume` green, 28 tests, in the Closet Necromancer session); papercraft done (`packs/papercraft/instruct.ts`, `npm run conformance -- papercraft` green, 28 tests, in the Paper Haunt session).

## 6 Shapes and placement
Requirement R13; the tasks are in `.kiro/specs/shapes/tasks.md`.
- [x] T-6.1 Seven primitives and anchored placement: `Shape` and `Solid` fields in `core/types.ts`, `core/shapes.ts`, anchored `core/model.ts`, real `measure()`, four shape laws. _Requirements: R13_
  - Test: the tests named in `.kiro/specs/shapes/tasks.md` S-1 to S-6. Status: green in the shapes session (`npm run typecheck`, `npm run lint`, `npm run conformance -- example`, `-- costume`, `-- papercraft`; `npm test` green apart from one `ui/iso.test.ts` test in the ui workstream's uncommitted change).
