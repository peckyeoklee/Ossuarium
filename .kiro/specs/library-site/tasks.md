# Tasks: library-site

Tick only when the named check ran green.

- [x] LS-1 Vite app with the skeleton-key aliases, bone accent, top bar and footer. _Requirements: L7.2, L8.3_
  - Test: `npx vite build apps/site --outDir /tmp/site-dist --emptyOutDir`; check.mjs `no page errors`. Status: green.
- [x] LS-2 Hero with the engine's real drawing and Try it / Read the docs. _Requirements: L1.1–L1.3_
  - Test: check.mjs hero checks. Status: green at 1440×900 and 390×844.
- [x] LS-3 Live demo on packs/example: parts with confidence, Confirm, 0.6 boundary, skill, player, ManualView. _Requirements: L2.1–L2.5_
  - Test: check.mjs demo checks and reduced-motion run; site.test.ts samples test. Status: green.
- [x] LS-4 Pipeline list (8 steps). _Requirements: L3.1_
  - Test: check.mjs `8 pipeline steps in order`. Status: green.
- [x] LS-5 Write a pack: minimal.ts plus the example files with copy buttons and keyboard tabs. _Requirements: L4.1–L4.3_
  - Test: site.test.ts line count and `conformance: gravestone`; check.mjs copy and tab checks. Status: green.
- [x] LS-6 API reference and type-checked quick start. _Requirements: L5.1, L5.2_
  - Test: `npm run typecheck`. Status: green. L5.1 is code review plus screenshot review.
- [x] LS-7 Conformance laws and red-then-green proof. _Requirements: L6.1, L6.2_
  - Test: site.test.ts law and proof tests. Status: green.
- [x] LS-8 App cards. _Requirements: L7.1_
  - Test: check.mjs `app cards link to ./costume/ and ./decor/`. Status: green.
- [x] LS-9 Keyboard, focus, 390 px. _Requirements: L8.1, L8.2_
  - Test: check.mjs focus-ring and horizontal-scroll checks. Status: green; screenshots reviewed.
- [x] LS-10 `npm run new-pack <id>`. _Requirements: L9.1_
  - Test: site.test.ts new-pack tests; manual run of `npm run new-pack tmp-site-check` (conformance 28 passed), folder deleted. Status: green.
- [ ] LS-11 Deploy at `/` with the apps at `./costume/` and `./decor/`. Owned by the deploy workstream (`scripts/build-site.mjs`); not done here.
