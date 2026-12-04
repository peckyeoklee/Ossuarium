# Requirements: closet-manual (Closet Necromancer, the costume flat-pack manual)

## Introduction
Closet Necromancer (`apps/closet-necromancer`, pack `packs/costume`) turns a costume photo into a flat-pack manual: "In the box" lists every part and how you get it (own it, buy it or make it), then numbered steps show each part going on, with a line-art diagram. The Necromancer speaks one or two short lines per screen. The manual is the payoff, rendered by `ui/ManualView` with the candle accent.

Verification sources:
- `apps/closet-necromancer/src/flow.test.ts` and `src/costume-pack.test.ts` (vitest): `npx vitest run apps/closet-necromancer`.
- `npm run conformance -- costume` (the engine's pack laws, including the manual laws and `manual-instruct-hook-has-text`).
- `apps/closet-necromancer/scripts/drive.mjs` (Playwright through npx against the built preview): writes `screenshots/drive-results.json` and the screenshots named below.
- "screenshot review": a person looked at the named file in `apps/closet-necromancer/screenshots/`.

## Glossary
- **Unsure part**: a part the reader gave a confidence strictly below 0.6. Exactly 0.6 is not unsure.
- **Brim**: a part the costume pack adds under every brimmed hat (`packs/costume/hats.ts`); the hat (the crown) sits on it. Readers never return one.
- **Change a part**: the panel beside the manual where the wearer picks Own it, Buy it or Make it for each part.

## C1 Flow
1. The app SHALL take the wearer through 4 screens in order: Picture, Check the parts, Skill and budget, Manual, with a stepper that lets them go back to any earlier screen. _Verified by: `every sample reaches a manual: pick, check the parts, skill and budget, manual` in flow.test.ts; drive.mjs runs all 4 screens for every sample_
2. WHEN the wearer picks any of the 4 sample photos THEN the app SHALL reach the finished manual in under 60 seconds of clicking, at 1440×900 and at 390×844. _Verified by: drive.mjs `results[].ms` and `clicks` in `screenshots/drive-results.json` (5 to 6 clicks per sample)_
3. WHEN the wearer uploads a photo AND no reader is reachable or the reading fails THEN the app SHALL go back to the Picture screen with a friendly line that steers to a sample, and SHALL NOT show a blank screen or a raw error. _Verified by: `an upload that cannot be read returns to the picture with a friendly notice` in flow.test.ts; drive.mjs upload step and screenshot review of `desktop-7-upload-no-reader.png`_

## C2 Check the parts
1. WHEN a reading has unsure parts THEN the app SHALL ask about each one ("Keep it" or "Leave it out"), mark it with a dashed outline and a "?", and leave it out of the manual and the totals until the wearer keeps it. A part at exactly 0.6 SHALL pass without asking. _Verified by: `an unsure part (below 0.6) stays out of the manual until kept; exactly 0.6 passes` in flow.test.ts; screenshot review of `desktop-witch-pink-skirt-2-confirm.png`_
2. WHEN the wearer keeps an unsure hat THEN its brim SHALL be kept with it. _Verified by: `an unsure hat brings its brim: keeping the hat keeps the brim` in flow.test.ts_
3. The wearer SHALL be able to remove any part except the root; its children move up to its parent. _Verified by: code review of `removePart` in `src/reading.ts` and the Remove buttons in `screens/Confirm.tsx` (no automated test of the button)_

## C3 The manual
1. The manual screen SHALL render the engine's `Manual` with `ui/ManualView` and `data-accent="candle"`, titled with the costume's name. _Verified by: drive.mjs waits for `.sk-manual`; screenshot review of `desktop-*-4-manual-full.png`_
2. WHEN the wearer picks Own it, Buy it or Make it for a part THEN the manual, the totals and the Necromancer's line SHALL update at once. A way that is not open (above the wearer's skill, or with no price found) SHALL be disabled with the reason as its tooltip. _Verified by: `change a part: own it, buy it or make it updates the manual and the total`, `says why a way is not open: skill, or no price found` in flow.test.ts; drive.mjs `change` result ($91.50 → $85.50); screenshot review of `desktop-5-change-own.png` and `mobile-5-change-drawer.png`_
3. WHEN the wearer presses "Print the manual" THEN only the manual SHALL print: the bar, the Necromancer's line, the totals, the Change a part panel and the footer are marked `sk-no-print`. _Verified by: drive.mjs print-media screenshot `print-preview.png` and `manual-print.pdf` (5 Letter pages); screenshot review of `print-preview.png`_
4. Tile notes and shopping lines SHALL use plain words ("Change a second-hand one", "Comes with the hat"), never the pack's tier ids or the engine's "(buy)" marker. _Verified by: `the manual shows plain words, not the pack's tier ids, and never estimates a price` in flow.test.ts_
5. The screen SHALL work at 390 px: the Change a part panel folds into a drawer above the manual. _Verified by: screenshot review of `mobile-*-4-manual-top.png` and `mobile-5-change-drawer.png`_

## C4 Prices and honesty
1. Every price on screen SHALL come from a `Price` with cents, currency, source, URL, capture date and kind, and SHALL show its provenance only through `ui/PriceInfo` (the ⓘ popover). A part with no price SHALL show "no price found", never an estimate. _Verified by: `every seeded price is labelled seeded, with source, URL and date` in costume-pack.test.ts; `the manual shows plain words, not the pack's tier ids, and never estimates a price` in flow.test.ts; screenshot review of `desktop-6-price-popover.png`_
2. The main UI SHALL show no engine words (no REPLAYED or SEEDED badges, no "prices come from the pack") and no time words (hours, deadline, tonight). _Verified by: `the Necromancer has no time words and no engine words` in flow.test.ts; `instruct words each step as a costume action, with at most 2 tips and no time words` in costume-pack.test.ts_

## C5 Costume pack: Instruct and the hat brim
1. The costume pack SHALL supply an `instruct` hook that words every step as a costume action by category and by how the part is got ("Pin the cape at both shoulders", "Hot-glue the crown to the brim", "Fit the felt covers over your shoes"), with short text and at most 2 practical tips. _Verified by: `manual-instruct-hook-has-text` in `npm run conformance -- costume`; `instruct words each step as a costume action, with at most 2 tips and no time words` in costume-pack.test.ts_
2. WHEN a reading has a brimmed hat THEN the pack SHALL put a brim (a thin cylinder) under it, with the hat's cone (or cylinder, for a top hat or wide hat) on top. Hoods and readings that already hold a brim SHALL be left alone. _Verified by: `a brimmed hat becomes a brim with the crown on it; hoods and readings that already hold a brim are left alone`, `the diagram draws a cone crown on a cylinder brim, on top of the wig` in costume-pack.test.ts; the shape laws in `npm run conformance -- costume`_
3. WHEN the hat is bought THEN the same purchase SHALL cover its brim, counted once. _Verified by: `a bought hat covers its brim: one purchase, the brim costs nothing on its own` in costume-pack.test.ts; `rule-i-shared-material-counted-once` in conformance_
4. The pack SHALL leave `core/` unchanged. _Verified by: `git diff --stat core/` is empty_
