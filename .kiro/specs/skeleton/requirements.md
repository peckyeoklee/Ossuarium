# Requirements: skeleton (Ossuarium engine)

## Introduction
The skeleton is the Ossuarium engine: it turns a picture of something complex into a flat-pack instruction manual, on any pack. The pipeline has eight steps: Read → Confirm → Model → Enumerate → Decide → Assemble → Instruct → Verdict. This spec replaces three earlier specs; the conflicts between them and how they were resolved are in `design.md` under `## Resolved contradictions`. It says nothing about who uses an app or what an app looks like; apps are built later on top (see `## Later`).

Status of the code: some of it exists on code branch 1 and code branch 2, and none of it is on this branch. Nothing here has been run green, so no task is ticked.

Scope cuts, deliberate: the exact multi-objective solver, sub-plans (kept as a typed extension point only), multi-reader fusion.

## Glossary
- **Ossuarium**: the one brand: this engine plus its library page (`apps/site`). Import the engine as `ossuarium` (`core/index.ts`) and the React components as `ossuarium/ui` (`ui/index.ts`). "Skeleton Key" is the retired name.
- **Part**: one component of the thing in the picture, with a category from the pack, a confidence from 0 to 1, and a parent in the part tree (one root).
- **Option**: one way to get a part: `kind` (`purchase`, `recipe` or `free`), a pack-defined tier label, `skill` 1 to 5, `cost` in integer cents or null (null means unpriced).
- **Plan**: one chosen option per part (or a `blocked`, `unpriced` or `needsConfirm` mark), the shopping list, totals, `sharedSavings` and the verdict.
- **Objective**: what Decide minimises. Default: integer cents, lower is better.
- **Reader**: a function the app supplies that turns a picture into parts. Core holds no SDK and no key.

## R1 Read
1. WHEN a picture is submitted THEN the engine SHALL call the injected reader and return its parts, each with a confidence from 0 to 1. _Verified by: `read-returns-parts` in core/read.test.ts_
2. IF the reader fails or times out THEN the engine SHALL return an error the app can show as "try again or use a sample", and SHALL NOT return an empty plan. _Verified by: `read-failure-is-error` in core/read.test.ts_
3. WHEN a replay reader answers THEN the result SHALL be labelled "replayed", so tests and demos are deterministic. _Verified by: `replay-is-labelled` in core/read.test.ts_
4. WHERE a pack declares no reader THEN the engine SHALL use the default reader that asks the user to confirm every part. _Verified by: `default-reader-confirms-all` in core/read.test.ts_
5. The reader interface SHALL accept any vision model, and core SHALL NOT import a model SDK or read a key. _Verified by: `core-has-no-sdk-import` in core/conformance/imports.test.ts_

## R2 Confirm
1. WHEN a part's confidence is strictly below 0.6 THEN the engine SHALL mark it `needsConfirm` and exclude it from totals until it is confirmed (exactly 0.6 passes). Rule (a). _Verified by: `rule-a-needs-confirm-below-0.6` in core/rules.test.ts_
2. WHEN the user adds, removes or renames a part THEN the engine SHALL redo Enumerate and Decide for the parts whose inputs changed. _Verified by: `confirm-edits-replan` in core/engine.test.ts_
3. IF the parts do not form one tree (exactly one root, every parent exists, no cycles) THEN the engine SHALL throw an error that names the offending part. _Verified by: `tree-check-names-part` in core/model.test.ts_

## R3 Model
1. WHEN the parts are confirmed THEN the engine SHALL build a deterministic low-poly model from the part tree and the pack's shape priors, one solid per part copy, with a box as the default form (other primitives and anchors: R13). _Verified by: `model-one-solid-per-copy` in core/model.test.ts_
2. WHERE a pack supplies `realise` THEN the engine SHALL use it instead of the default form. _Verified by: `model-uses-realise` in core/model.test.ts_
3. IF modelling fails THEN the engine SHALL still price the plan and mark the model "model unavailable". _Verified by: `model-failure-still-prices` in core/model.test.ts_
4. WHERE a part has `shape: null` THEN the engine SHALL give it no solid. _Verified by: `shape-null-has-no-solid` in core/model.test.ts_
5. WHEN an option has kind `recipe` THEN the engine SHALL derive its material quantities from the part's solid (area or volume times the recipe factor). _Verified by: `recipe-quantity-from-solid` in core/model.test.ts_
6. The model SHALL be a pure function of the confirmed parts, the priors and the settings. _Verified by: `model-is-deterministic` in core/model.test.ts_
7. The model SHALL place every non-root solid within 2 mm of its parent, with no solid's centre inside another solid. _Verified by: `law-touches-parent-no-centre-inside` in core/conformance/laws.ts_
8. The model's overall height SHALL be within 1% of the target height (`Settings.heightMm`, supplied by the app), and mirror copies SHALL be symmetric within 1 mm. _Verified by: `law-height-and-mirror` in core/conformance/laws.ts_
9. The model SHALL be unchanged when the picture is translated or uniformly scaled. _Verified by: `law-translation-scale-invariance` in core/conformance/laws.ts_

## R4 Enumerate
1. WHEN a part is confirmed THEN the engine SHALL call the pack's `options(part, ctx)` and collect the returned options. _Verified by: `enumerate-calls-options` in core/engine.test.ts_
2. The engine SHALL supply pricing only as `ctx.price`, and a pack SHALL NOT fetch a price itself. _Verified by: `pack-never-fetches` in core/conformance/imports.test.ts_
3. IF a pack's `judge` is absent THEN the engine SHALL use the default judge, which hides options above the user's skill and excludes null prices. _Verified by: `default-judge-hides-and-excludes` in core/engine.test.ts_

## R5 Decide
1. WHEN no parts are found THEN the engine SHALL return a valid empty plan with total 0 and no throw, and the verdict SHALL say nothing was found. Rule (b). _Verified by: `rule-b-empty-plan` in core/rules.test.ts_
2. The engine SHALL choose per part the option with the best objective, breaking ties by lower skill and then lower option id. Rule (c). _Verified by: `rule-c-cheapest-then-skill-then-id` in core/rules.test.ts_
3. The engine SHALL hide options above the user's skill and keep them as excluded records with a reason such as "needs skill 4". Rule (d). _Verified by: `rule-d-skill-excluded-with-reason` in core/rules.test.ts_
4. WHEN no option fits the user's skill THEN the engine SHALL mark the part `blocked` with `lowestSkillNeeded` and continue planning. Rule (e). _Verified by: `rule-e-blocked-part-continues` in core/rules.test.ts_
5. The engine SHALL treat `own` as cost 0 only when the user declares it for that part, and never infer it. Rule (f). _Verified by: `rule-f-own-only-when-declared` in core/rules.test.ts_
6. The engine SHALL show an option with null cost, SHALL NOT choose it while a priced option exists, SHALL NOT add it to totals, and SHALL mark a part whose options are all unpriced as `unpriced`, so totals read "$X + N unpriced". Rule (g). _Verified by: `rule-g-null-cost-unpriced` in core/rules.test.ts_
7. WHEN the budget is 0 THEN the engine SHALL allow only `free` options and list the cents gap for parts that cannot be free, and WHERE no budget is given the engine SHALL treat it as unbounded. Rule (j). _Verified by: `rule-j-zero-budget-free-only` in core/rules.test.ts_
8. WHEN the total exceeds the budget THEN the plan SHALL state the overage in cents and rank parts by cost contribution. Rule (k). _Verified by: `rule-k-overage-and-ranking` in core/rules.test.ts_
9. WHERE the user sets `maxMakes` THEN Decide SHALL allow at most that many `recipe` selections (a `covers` group counts as one), choosing which parts to make by greatest cents saved against the next-cheapest option, with ties in the deterministic order, and shared materials SHALL affect cost only, not the count. Rule maxMakes. _Verified by: `rule-maxmakes-limits-recipes` in core/rules.test.ts_
10. WHERE `maxMakes` is not set THEN the engine SHALL apply no limit (default unlimited). _Verified by: `maxmakes-default-unlimited` in core/rules.test.ts_

Known limitation: without `maxMakes`, a skilled user's plan becomes "make everything" whenever making is the cheapest option. `maxMakes` is a count cap on `recipe` selections and exists for that case, with a visible slider in any app.

## R6 Assemble
1. WHEN a plan is assembled THEN the engine SHALL produce a shopping list, totals, links and `sharedSavings`. _Verified by: `assemble-has-list-totals-links` in core/assemble.test.ts_
2. WHEN several parts use one material THEN the engine SHALL count it once as real pack purchases in the shopping list, and `sharedSavings` SHALL equal the sum of per-part costs minus the list cost. Rule (i). _Verified by: `rule-i-shared-material-counted-once` in core/rules.test.ts_
3. WHERE a pack declares no `links` module THEN the engine SHALL attach plain search links with no price. _Verified by: `default-links-are-search-only` in core/assemble.test.ts_
4. WHERE an option has `covers` THEN one option SHALL stand for all the listed parts and be counted once. _Verified by: `covers-counted-once` in core/rules.test.ts_

## R7 Verdict
1. WHEN a plan is assembled and its manual built (Instruct) THEN the engine SHALL call the pack's `verdict(plan)` and return its one-line answer with the plan. _Verified by: `verdict-called-on-plan` in core/engine.test.ts_
2. IF the plan is empty THEN the verdict SHALL say nothing was found. _Verified by: `rule-b-empty-plan` in core/rules.test.ts_

## R8 Pack contract (listed once)
A pack is a folder `packs/<id>/` whose default export is `definePack({...})`.

1. A pack SHALL supply `id`, `name`, `categories` (each with its allowed kinds), `shapes` (category to shape prior, default box), `skillScale` (levels 1 to 5, each with a label and an example), `options(part, ctx)`, `objective`, `verdict(plan)` and `samples`. _Verified by: `definepack-requires-fields` in core/pack.test.ts_
2. A pack MAY supply `theme`, `judge`, `reader`, `recipes`, `links`, `realise`, `subPlans` and `instruct`, and the engine SHALL supply a default for each except `recipes`, `realise` and `subPlans` (the default for `instruct` is the generic wording in `.kiro/specs/instruct`). _Verified by: `definepack-optional-defaults` in core/pack.test.ts_
3. WHERE any option has kind `recipe` THEN the pack SHALL supply `recipes`. _Verified by: `definepack-recipes-required-for-recipe` in core/pack.test.ts_
4. IF `definePack` finds an invalid pack THEN it SHALL throw an error naming the field. _Verified by: `definepack-names-field` in core/pack.test.ts_
5. A pack SHALL NOT import from another pack, SHALL import from core only types, `definePack` and the reader interface, and SHALL NOT modify core. _Verified by: `pack-import-rule` in core/conformance/imports.test.ts_
6. WHEN a pack is added THEN `git diff --stat core/` SHALL be empty, and conformance SHALL go red on a deliberately broken pack and green when it is fixed. _Verified by: manual. The `genericity-proof` checklist in docs/HONESTY.md plus `npm run conformance -- <id>` output; no script checks the empty diff_
7. The `subPlans?` field SHALL exist typed as an extension point and is designed, not built. _Verified by: `subplans-field-typed` in core/pack.test.ts_
8. The pack contract's `objective` SHALL default to integer cents, lower is better, and a pack MAY override unit, format and comparison. _Verified by: `objective-default-and-override` in core/pack.test.ts_

## R9 Money and validation
1. The engine SHALL hold money as integer cents everywhere in core and show it as dollars. _Verified by: `money-is-integer-cents` in core/rules.test.ts_
2. A price SHALL carry cents, currency, source name, URL, capture date and kind (`live`, `seeded` or `replayed`), `definePack` and a conformance law SHALL reject any priced option without source and date (a runtime check), and no estimated price SHALL exist. Rule (h). _Verified by: `rule-h-price-has-evidence` in core/rules.test.ts_
3. IF cents are non-integer or negative, copies are below 1, or a value is NaN THEN the engine SHALL throw a RangeError naming the field. _Verified by: `validation-rangeerror-names-field` in core/rules.test.ts_

4. WHERE an option has both `cost` and `price` THEN `definePack` SHALL require `cost` to equal `price.cents`, and SHALL require `price` to be absent when `cost` is null. _Verified by: `option-cost-matches-price` in core/pack.test.ts_

## R10 Evidence
1. The engine SHALL label every price `live`, `seeded` or `replayed` and SHALL show "no price found" instead of an estimate. _Verified by: `evidence-labels-and-no-estimates` in core/rules.test.ts_
2. The sourcing server SHALL return every priced listing with source, URL, amount, currency, capture time and kind, SHALL return no price on a search link, and SHALL return no `*.myshopify.com` URL. _Verified by: `sourcing-evidence` in mcp/sourcing/sourcing.test.ts_
3. The docs and UI SHALL NOT state a number (users, savings, accuracy, test results) unless it comes from a committed output. _Verified by: `npm run evidence` scan of README and docs_

## R11 Release gate
1. WHEN the code branches are merged THEN typecheck, tests and conformance SHALL be green on main before any pack or app work. _Verified by: manual. `baseline.yml` run summary, then the same three commands on main_
2. WHEN the feature freeze passes THEN a tagged commit SHALL exist and a fresh clone SHALL run the README commands to green. _Verified by: manual. `git tag --points-at HEAD` and a clean-clone run_

## R12 Instruct
Instruct (step 7, between Assemble and Verdict) turns the decided plan and the model into a `Manual`. See `.kiro/specs/instruct/requirements.md`.

## R13 Shapes and placement
Seven primitives (box, cylinder, cone, sphere, wedge, pyramid, cutout) inside each solid's bounding box, children placed flush on an anchor face of their parent at an optional `at` position, mirrored copies on opposite faces, and `measure()` from each primitive's real area and volume. Every new `Shape` field is optional: a pack that sets none gets the same model as before. See `.kiro/specs/shapes/requirements.md`.

## Not built
- Sub-plans across packs: designed, not built (the old "remaining budget" rule was circular and it has no demo value). One stretch task only.
- Merging the output of several readers, the AI reader's schema work beyond the injected function, and recorded-reading accuracy evals: later.
- Live YouTube or Shopify results beyond replay: the demo uses seeded and replayed data.
- `covers`, if it is dropped at the freeze: R6.4 and its test go with it.
- Export as JSON or printable page: later, app level.

## Later
Apps are built later on top of the skeleton as packs and are specified separately.
