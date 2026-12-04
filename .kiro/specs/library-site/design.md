# Design: library-site

## Shape of the app
```
apps/site/
  index.html            data-accent="bone", favicon
  vite.config.ts        aliases ossuarium → core/index.ts, ossuarium/ui → ui/index.ts (match tsconfig paths)
  src/main.tsx          mounts <App/>, sets the accent
  src/App.tsx           top bar, sections in order, footer
  src/engine.ts         the real engine on packs/example: sessionFor(sample, skill), confirmedPlan(), cardArt()
  src/sources.ts        every code sample and the proof file, imported with ?raw
  src/laws.ts           law ids parsed from core/conformance/laws.ts?raw, plus 1 line of text per law
  src/highlight.ts      a 50-line TypeScript tokenizer (no dependency)
  src/Code.tsx          CodeBlock, Command and CopyButton (clipboard API with a textarea fallback)
  src/pictures.ts       flat inline SVG stand-ins for the 3 sample photos
  src/sections/         Hero, Demo, Pipeline, WritePack, ApiRef, Conformance, Apps
  src/snippets/quickstart.ts   type-checked usage example shown in the API section
  src/site.test.ts      vitest: law ids, line count, highlighter round-trip, proof, samples, new-pack ids
  scripts/check.mjs     Playwright end to end + screenshots
```

## Decisions
- **No drift.** Code on the page is the file itself (`?raw`). Law ids are parsed from the source text of `laws.ts` instead of importing `allLaws`, which would bundle fast-check into the page; `site.test.ts` checks the parsed ids equal `allLaws.map(l => l.id)`, so a parser break fails `npm test`. The primitive and anchor lists in the API table come from core's `PRIMITIVES` and `ANCHORS`.
- **Minimal pack.** `packs/example` (without minimal.ts) is 217 lines across 8 files, so "~50 lines" is carried by `packs/example/minimal.ts` (a foam gravestone: box plinth, cutout headstone, sphere skull). The page prints its measured line count; a test keeps it in 40 to 55 and runs the full conformance suite on it. It uses relative core imports because packs must (the import law) and vitest has no alias.
- **Example pack additions.** An `instruct` hook (step wording only), a third sample `birdhouse-pole` (a new `pole` category, a perch at exactly 0.6 and a hook at 0.45 to demonstrate the boundary), corner posts moved to the back corner with `at` so they don't hide inside the body, and the demo price source name updated to the current brand. Conformance stays green (28 tests).
- **Manual title.** Core titles a manual after its root part ("Base board"). The page passes the sample's name as the title to `ManualView`; core is unchanged.
- **Demo layout.** Desktop: inputs on the left (picture, parts, skill, total) and a sticky paper player on the right. Mobile: picture, then the player, then the parts. The full `ManualView` is behind "Open the full manual", so the page is not 3 screens of manual before the docs.
- **Motion.** Only what changes animates: parts fade in (200 ms), the player crossfades its drawing (240 ms). Autoplay runs once when the demo scrolls into view and never with `prefers-reduced-motion`.
- **Design rules.** One accent (bone), paper only where the manual is shown, borders only on code, the paper sheet and the app cards. The primary button's accent glow from `ui/` is turned off on this page (scoped CSS, `ui/` unchanged).
- **new-pack.** `scripts/new-pack.mjs` exports `idProblem` and is tested by spawning `node scripts/new-pack.mjs` with bad ids (no repo vitest include for `scripts/`). A tiny `apps/site/src/node-shim.d.ts` types the 2 node calls, as `server/node-shim.d.ts` does, since the repo has no `@types/node`.
