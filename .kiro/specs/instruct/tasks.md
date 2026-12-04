# Tasks: instruct

A box is ticked only when its named verifying tests ran green in the session that changed the code. Nothing here is committed yet; the work is in the working tree of branch `rework`.

- [x] I-1 Manual types in `core/types.ts` (`GetHow`, `BoxLine`, `ManualStep`, `Manual`, required `Plan.manual`). _Requirements: R1.1_
  - Test: `npm run typecheck`. Status: green.
- [x] I-2 `core/instruct.ts`: ordering, grouping, transparency for held-back parts, box lines, generic wording, scenes. _Requirements: R1.2 to R1.8, R2.1 to R2.4, R3.1, R4.1 to R4.4_
  - Test: `instruct-groups-siblings`, `instruct-generic-titles`, `instruct-box-lines`, `instruct-covers`, `instruct-missing-parts`, `instruct-held-back-parent`, `instruct-scene`, `instruct-model-unavailable`, `instruct-empty-parts`, `instruct-laws-on-random-trees` in core/instruct.test.ts. Status: green.
- [x] I-3 Optional `instruct` hook on `PackInput`, checked by `definePack`; empty hook text throws `PackError` naming `instruct`. _Requirements: R3.2, R3.3_
  - Test: `instruct-hook-overrides`, `definepack-instruct-must-be-function` in core/instruct.test.ts. Status: green.
- [x] I-4 Wire Instruct into `core/steps.ts`, `core/engine.ts` (Assemble → Instruct → Verdict) and `core/index.ts`; `assemble()` returns `Omit<Plan, "verdict" | "manual">`. _Requirements: R1.1_
  - Test: `plan-has-manual` in core/instruct.test.ts. Status: green.
- [x] I-5 Manual laws 1 to 6 and the hook law in `core/conformance/laws.ts`, as fast-check properties per pack. _Requirements: R1.2, R1.3, R1.4, R1.6, R1.7, R2.1, R3.4_
  - Test: `manual-every-part-once`, `manual-parent-before-child`, `manual-root-first`, `manual-held-back-left-out`, `manual-deterministic`, `manual-in-the-box-one-line-per-part`, `manual-instruct-hook-has-text` via `npm run conformance` (example, costume, papercraft); `manual-laws-red-on-a-broken-instruct-hook` in core/conformance/laws.test.ts. Status: green.
- [x] I-6 `scripts/demo.ts` prints the Instruct step (8 steps). _Requirements: R1.1_
  - Test: `npm run demo -- --step instruct` prints the manual. Status: ran, prints the manual.
- [x] I-7 Packs add their own `instruct` hook (costume, papercraft). _Requirements: R3.2, R3.4_
  - Test: `manual-instruct-hook-has-text` via `npm run conformance -- <id>`. Status: Re-run green on 4 Dec in the docs session (3B): `packs/costume/instruct.ts` and `packs/papercraft/instruct.ts` exist and `manual-instruct-hook-has-text` passed in `npm run conformance` for both.
