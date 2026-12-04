# Requirements: instruct (Skeleton Key engine, pipeline step 7)

## Introduction
Instruct is the seventh of eight pipeline steps: Read → Confirm → Model → Enumerate → Decide → Assemble → Instruct → Verdict. It turns the decided plan and the model into a `Manual`, a flat-pack instruction manual: "In the box" (every part and how you get it) and numbered steps, each with a scene of the new part attaching to what is already built. Core holds no domain words; a pack may word the steps through the optional `instruct` hook. The `Manual` types are in `core/types.ts`; the code is `core/instruct.ts`. There is no time dimension: no step carries minutes.

## Glossary
- **Included part**: a part with `needsConfirm` false after Confirm.
- **Held-back part**: a part with `needsConfirm` true. It is left out of the manual.
- **onto**: the part a step attaches to: the nearest included ancestor of the step's parts, or null.
- **how**: `GetHow`, one of `own`, `buy`, `make`, `missing`.

## R1 Ordering and grouping
1. WHEN a plan is assembled THEN the engine SHALL run Instruct after Assemble and before Verdict, and the verdict SHALL receive the plan including its manual. _Verified by: `plan-has-manual` in core/instruct.test.ts_
2. The engine SHALL put every included part in exactly one step, numbered from 1 without gaps. Law 1. _Verified by: `manual-every-part-once` in core/conformance/laws.ts_
3. The engine SHALL place each part's step after the step of its nearest included ancestor, and SHALL set the step's `onto` to that ancestor. Law 2. _Verified by: `manual-parent-before-child` in core/conformance/laws.ts_
4. WHEN the root is included THEN step 1 SHALL hold only the root, with `onto` null; WHEN the root is held back THEN step 1 SHALL have `onto` null. Law 3. _Verified by: `manual-root-first` in core/conformance/laws.ts_
5. The engine SHALL walk depth first from the root, ordering the children of each part by the pack's category order (unknown categories last) and then by part id, and SHALL group adjacent children with the same category and the same how into one step. _Verified by: `instruct-groups-siblings` in core/instruct.test.ts_
6. WHEN a part is held back THEN the engine SHALL leave it out of the steps, the scenes and "in the box", and its included children SHALL attach to its nearest included ancestor. Law 4. _Verified by: `manual-held-back-left-out` in core/conformance/laws.ts; `instruct-held-back-parent` in core/instruct.test.ts_
7. The same input SHALL always give the same manual. Law 5. _Verified by: `manual-deterministic` in core/conformance/laws.ts_
8. WHEN there are no parts THEN the manual SHALL have no steps and an empty "in the box". _Verified by: `instruct-empty-parts` in core/instruct.test.ts_

## R2 In the box
1. The manual's `inTheBox` SHALL have exactly one line per included part, in step order, and `materials` SHALL be Assemble's shopping list unchanged. Law 6. _Verified by: `manual-in-the-box-one-line-per-part` in core/conformance/laws.ts_
2. WHEN a part has a chosen option THEN its line SHALL map free to own, purchase to buy and recipe to make, carry the option cost times the copies (once when the option covers other parts) or null for no price, and carry the option tier as its note. _Verified by: `instruct-box-lines` in core/instruct.test.ts_
3. WHEN a part is covered by another part's option THEN its line SHALL cost 0 with the note "comes with <owner label>", and the owner's line SHALL carry the cover cost once. _Verified by: `instruct-covers` in core/instruct.test.ts_
4. WHEN a part is blocked, unpriced or not free THEN its line SHALL be `missing` with cents null and the note "needs skill N", "no price found" or "not free". _Verified by: `instruct-missing-parts` in core/instruct.test.ts_

## R3 Wording
1. WHERE the pack has no `instruct` hook THEN the engine SHALL title steps "Start with the <label>", "Attach the <label> to the <parent label>" or "Attach the <n> <category plural> to the <parent label>", and SHALL give a generic text per how. _Verified by: `instruct-generic-titles` in core/instruct.test.ts_
2. WHERE the pack has an `instruct` hook THEN the engine SHALL call it once per step with the step's first part, its chosen option (null when missing), the `onto` part and the other parts of the step, and its title (when non-empty), text and tips SHALL replace the generic ones. _Verified by: `instruct-hook-overrides` in core/instruct.test.ts_
3. IF the hook returns an empty or non-string text THEN the engine SHALL throw a `PackError` naming `instruct`, and IF `instruct` is present but not a function THEN `definePack` SHALL throw naming `instruct`. _Verified by: `instruct-hook-overrides`, `definepack-instruct-must-be-function` in core/instruct.test.ts_
4. WHERE a pack has an `instruct` hook THEN it SHALL return non-empty text for every sample part, with no option and with each of its options. _Verified by: `manual-instruct-hook-has-text` in core/conformance/laws.ts; `manual-laws-red-on-a-broken-instruct-hook` in core/conformance/laws.test.ts_

## R4 Scene
1. Each step's scene SHALL hold the solids of every included part built so far, including this step's, and SHALL highlight this step's parts. _Verified by: `instruct-scene` in core/instruct.test.ts_
2. The explode offset SHALL point from the `onto` part's first solid to the mean centre of the highlighted solids, with length 0.6 times their largest size, rounded to 0.01 mm, and SHALL be [0, 0, 0] for a step with `onto` null or with no solids. _Verified by: `instruct-scene` in core/instruct.test.ts_
3. IF the model is unavailable THEN every scene SHALL have no solids and explode [0, 0, 0], and the manual SHALL still list every step. _Verified by: `instruct-model-unavailable` in core/instruct.test.ts_
4. On any random tree, the ordering, box and determinism rules above SHALL hold. _Verified by: `instruct-laws-on-random-trees` in core/instruct.test.ts_
