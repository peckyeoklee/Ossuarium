# Requirements: library-site (the Skeleton Key library page)

## Introduction
`apps/site` is the landing page judges see first: a developer docs page for the Skeleton Key engine with a live demo. Bone accent (`data-accent="bone"`), built from `ui/`. It runs the real engine in the browser on `packs/example` with the replay reader, and every code sample, law id and proof on the page is imported from the file it describes, so it cannot drift. Deploy path: `/` (Closet Necromancer at `./costume/`, Paper Haunt at `./decor/`).

Verification sources:
- `apps/site/src/site.test.ts` (vitest, part of `npm test`): `npx vitest run apps/site`.
- `apps/site/scripts/check.mjs` (Playwright through npx against the built preview at 1440×900 and 390×844, plus a reduced-motion run): prints PASS/FAIL per check and writes `apps/site/screenshots/*.png`.
- "screenshot review": a person looked at the named file in `apps/site/screenshots/`.

## Glossary
- **Waiting part**: a part with confidence strictly below 0.6. Exactly 0.6 is not waiting.
- **Player**: the demo's step-by-step view of the manual (one step's drawing and text at a time).

## L1 Hero
1. The page SHALL open with the headline "Turn a picture of anything into a flat-pack manual." and 2 actions, "Try it" and "Read the docs". _Verified by: check.mjs clicks the "Try it" link; screenshot review of `desktop-hero.png`, `mobile-hero.png`_
2. The hero SHALL show the engine's own drawing of a real sample's finished scene (the last step of the `birdhouse-full` manual), not a mock-up. _Verified by: check.mjs `hero drawing has the birdhouse's solids` (7 solids)_
3. WHEN the visitor presses "Try it" THEN the page SHALL scroll to the demo and replay the reading. _Verified by: check.mjs `Try it scrolls to the demo`_

## L2 Live demo
1. The demo SHALL run `createSession` from `skeleton-key` with `replayReader(sample.reading)` and the sample's seeded prices, for each sample in `packs/example`. _Verified by: code review of `apps/site/src/engine.ts`; check.mjs `parts appear after reading`_
2. WHEN a reading has a waiting part THEN the part SHALL be shown faded with a "?" and a Confirm button, and SHALL stay out of the manual and the total until confirmed. A part at exactly 0.6 SHALL be counted without asking. _Verified by: check.mjs `waiting part is faded`, `waiting part shows "?"`, `confirming the hook adds its step`, `a part at exactly 0.60 is counted`; site.test.ts `the demo samples: …`_
3. The player SHALL build the manual 1 step at a time with its own drawing, title and text, advance on its own once, and offer Back, Next, a dot per step and Replay. With `prefers-reduced-motion` it SHALL NOT autoplay. _Verified by: check.mjs `the player advances on its own`, `reduced motion: player does not autoplay`_
4. Changing the skill (1 to 5) SHALL re-plan and update the total and the verdict. _Verified by: check.mjs `skill 5 changes the total` ($36.46 → $23.47 on the pole sample)_
5. The full manual SHALL be available as `ui/ManualView`, with each price's source in its ⓘ popover. _Verified by: check.mjs `price ⓘ opens`; screenshot review of `desktop-manual.png`_

## L3 Pipeline
1. The page SHALL list the 8 steps in order, Read → Confirm → Model → Enumerate → Decide → Assemble → Instruct → Verdict, each with 1 line and the pack field it calls, as a numbered list (no icon cards). _Verified by: check.mjs `8 pipeline steps in order`; screenshot review of `desktop-pipeline.png`_

## L4 Write a pack
1. The section SHALL show the real `packs/example` files, imported with `?raw`, with a copy button per file. _Verified by: check.mjs `copy button copies options.ts`, `copy button says Copied`_
2. The headline claims "~50 lines"; the minimal pack `packs/example/minimal.ts` SHALL stay between 40 and 55 lines, the page SHALL print its measured count, and it SHALL pass every conformance law. _Verified by: site.test.ts `"Write a pack in ~50 lines" stays true…` and the `conformance: gravestone` block_
3. The file tabs SHALL work by keyboard (arrow keys, Home, End). _Verified by: check.mjs `ArrowRight moves to the next tab`_

## L5 API reference
1. The page SHALL document `runPipeline`, `createSession` (and the session's methods), `definePack` with the `PackInput` fields, `Manual`/`BoxLine`/`ManualStep`, the `instruct` hook and `Shape`, with the primitive and anchor lists taken from core's `PRIMITIVES` and `ANCHORS`. _Verified by: code review of `apps/site/src/sections/ApiRef.tsx` against `core/index.ts`, `core/engine.ts`, `core/pack.ts`, `core/types.ts`; screenshot review of `desktop-api.png`_
2. The quick-start sample SHALL type-check against the engine. _Verified by: `npm run typecheck` (it includes `apps/site/src/snippets/quickstart.ts`)_

## L6 Conformance
1. The page SHALL list exactly the law ids in `core/conformance/laws.ts`, read from its source at build time, each with 1 line of text. _Verified by: site.test.ts `lists exactly the law ids…`; check.mjs `every law has a description`_
2. The page SHALL show the red-then-green run from `docs/proof/papercraft-red-green.txt`, imported with `?raw`, and no other test numbers. _Verified by: site.test.ts `the red-then-green proof splits…`; screenshot review of `desktop-conformance.png`_

## L7 Apps and footer
1. 2 large cards SHALL link to `./costume/` (Closet Necromancer) and `./decor/` (Paper Haunt), each with 1 line. _Verified by: check.mjs `app cards link to ./costume/ and ./decor/`_
2. The footer SHALL link to https://github.com/peckyeoklee/ossuary- and say MIT licence. _Verified by: screenshot review of `desktop-footer.png`_

## L8 Quality
1. Every interactive element SHALL be reachable by keyboard with a visible focus ring, and the page SHALL not scroll sideways at 390 px. _Verified by: check.mjs `first 14 tab stops show a focus ring`, `no horizontal page scroll` (both viewports)_
2. The page SHALL follow `.kiro/steering/design-quality.md`: no gradients or glow, no emoji, no eyebrow labels on every section, monospace only for code and commands, digits in headings. _Verified by: screenshot review of every file in `apps/site/screenshots/`_
3. The page SHALL load without console errors. _Verified by: check.mjs `no page errors`_

## L9 new-pack script
1. `npm run new-pack <id>` SHALL reject an id that is empty, not lowercase kebab-case, shorter than 2 or longer than 40 characters, or reserved; SHALL refuse to overwrite an existing folder; otherwise copy `packs/example` (without tests and `minimal.ts`) with the id and name replaced, then run `npm run conformance -- <id>`. _Verified by: site.test.ts `npm run new-pack: id validation` (9 refusals and the overwrite case); a manual run of `npm run new-pack tmp-site-check` passed conformance (28 tests) and the folder was deleted after_
