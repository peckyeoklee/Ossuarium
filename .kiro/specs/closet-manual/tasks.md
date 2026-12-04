# Tasks: closet-manual

A box is ticked only when its verifying check ran green in the session that changed the code.

- [x] CM-1 Costume `instruct` hook with costume steps per category and way, at most 2 tips. _Requirements: C5.1_
  - Check: `npm run conformance -- costume` (28 passed); `instruct words each step…` in costume-pack.test.ts.
- [x] CM-2 Hat brim: `withBrims`, `brim` category and shape, `realise` for top and wide crowns, bought hat covers its brim. _Requirements: C5.2, C5.3_
  - Check: the 3 brim tests in costume-pack.test.ts; conformance shape laws.
- [x] CM-3 Pure flow and manual logic (`flow.ts`, `manual.ts`, `lines.ts`). _Requirements: C1.1, C1.3, C2.1, C2.2, C3.2, C3.4, C4.2_
  - Check: `npx vitest run apps/closet-necromancer` (30 passed).
- [x] CM-4 Screens: Pick (with a real manual step as preview), Check the parts, Skill and budget, Manual with Change a part and Print. _Requirements: C1, C2, C3_
  - Check: drive.mjs, every sample at 1440×900 and 390×844, no page errors; screenshots reviewed.
- [x] CM-5 Remove engine-speak and time words from the UI; prices only through PriceInfo. _Requirements: C4_
  - Check: `the Necromancer has no time words and no engine words`; screenshot review of `desktop-6-price-popover.png`.
- [x] CM-6 Print only the manual. _Requirements: C3.3_
  - Check: drive.mjs `print-preview.png` and `manual-print.pdf`, reviewed.
- [x] CM-7 Delete the unused chat code (`src/chat/`, `Witch.tsx`, `listings.ts`, `theme.ts`, `solve.ts`). Checked 4 Dec in the docs session (3B): none of the files exist in `apps/closet-necromancer/src/`, and `npm run typecheck` and `npm run check` are green.
