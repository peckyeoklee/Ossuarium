# Kiro handoff: prompts for the 4 Dec rework

This is the record of the prompts pasted into Kiro during the 4 Dec rework, kept as they were written. Three things changed afterwards: the brand was renamed from "Skeleton Key" to **Ossuarium**, `apps/papercraft` was renamed to `apps/paper-haunt`, and the design moved to the Riso look in `.kiro/steering/design-system.md`. Where a prompt below says otherwise, the steering files win.

Every session loads `.kiro/steering/north-star.md` automatically, so the prompts below stay short.

**Spec** means start the session in Spec mode: approve requirements, then design, then tasks, then run the tasks. **Vibe** means a normal chat.
Run the prompts in order within a phase. Prompts in the same phase can run in separate sessions because they own different files.
Commit after each prompt finishes.

---

## Phase 0 (Vibe, about 15 min)

```
Read #north-star.md. Then clean up for the rework:
1. Create git tag archive/pre-rework on the current commit.
2. Delete apps/ossuarium, apps/lab, apps/playground and apps/hero. If apps/papercraft or anything else imports from apps/hero, move those files into packs/papercraft or ui/ first and fix the imports.
3. Remove their scripts from package.json and from scripts/build-site.mjs.
4. Run npm run typecheck, npm run lint and npm test, and fix anything the deletions broke.
5. Commit: "chore: cut extra apps for the flat-pack manual rework".
```

## Phase 1: two sessions in parallel

### 1A: Engine, the Instruct step (Spec, name it `instruct`)

```
Spec for the new Instruct pipeline step described in #north-star.md (the Manual contract, ordering rule and 6 laws).
Requirements: Plan gains `manual: Manual`; packs may add an optional `instruct` hook; the engine gives generic titles and text when a pack has none; held-back parts are left out.
Design: a new core/instruct.ts called from core/steps.ts and core/engine.ts after Assemble. Keep core free of UI and domain knowledge.
Tasks must include: types in core/types.ts, the optional hook in core/pack.ts, the 6 laws as fast-check properties in core/conformance/laws.ts, example tests in core/instruct.test.ts, and exports from core/index.ts.
Also update .kiro/specs/skeleton (requirements, design, tasks) so it lists 8 steps.
Done = npm run check and npm run conformance pass for example, costume and papercraft.
```

### 1B: Design system and ManualView (Spec, name it `ui`)

```
Spec for the shared design system in ui/ described in #north-star.md (design rules).
Tokens: a dark crypt base plus three accents (library bone, costume candle gold, decor pumpkin). Pick one display font and one body font, self-hosted or Google Fonts.
Components: Button, Stepper, Card, PhotoPicker, PriceInfo (the ⓘ popover with source, date and kind), and ManualView.
ManualView takes a Manual (the type in north-star) and renders: a cover, an "In the box" page (part tiles with ×copies and an own/buy/make badge), then one panel per step with an isometric SVG of scene.solids (earlier parts light grey, highlighted parts bold black line art, offset by scene.explode), a big step number and short text. It prints on white A4/Letter with @media print.
Build it against a hand-written fixture Manual in ui/fixtures.ts so it doesn't wait for the engine. Add a tiny preview page: npm run ui:preview.
Done = typecheck and lint pass, plus a screenshot of the preview, screen and print.
```

### 1C: Real shapes and placement (Spec, name it `shapes`). Run after Phase 0, before Phase 2.

```
Spec for the "Shapes and placement contract" section of #north-star.md.

The problem: every part is a box, and core/model.ts stacks every child on its parent's top face. A pumpkin renders as a cube, a witch hat as two boxes, and with the real engine the bat's wings stick up out of its head instead of out of its sides. The bat in ui/fixtures.ts only looks right because it was placed by hand.

Requirements:
1. Shape gains the optional kind, axis, outline, anchor, at and mirror fields exactly as in north-star. Existing packs must pass conformance with no changes.
2. core/model.ts places children on their anchor face at the `at` position. Mirrored copies go to opposite faces. Put primitive geometry in a new core/shapes.ts and keep model.ts at 120 lines or fewer.
3. measure() in core/pack.ts uses each primitive's real area and volume.
4. ui/iso.ts and ui/IsoDiagram.tsx draw all 7 primitives as low-poly line art in the current style (sorted back to front, bold silhouette, light inner edges), and the explode arrow still works. Small parts get a minimum drawn size so eyes and fangs stay visible.
5. The 4 new laws in north-star, as fast-check properties in core/conformance/laws.ts.
6. Update the shape priors so the samples look like what they are:
   - packs/example: a birdhouse with a pyramid roof and a cylinder perch.
   - packs/costume: hat = cone crown on a thin cylinder brim, cape = cutout on the back anchor, wand = thin cylinder.
   - packs/papercraft: head and body may be sphere or cylinder, horns = cone, wings = cutout on left/right with mirror, tail = cone on the back.
   Map engine primitives to the papercraft nets that already exist: cone→pyramid, wedge→triprism, cylinder and sphere→hexprism, cutout→cutout.
7. Replace the hand-placed solids in ui/fixtures.ts with real engine output (run the pipeline on a sample) so the preview shows the actual engine: a bat with side wings, a round jack-o'-lantern with a stem, and a ghost (a cutout body with a sphere head).

Design: write the anchor maths as a small table (face normal, the in-plane axes for `at`, and the opposite face for mirror) and add one test per anchor.
Done = npm run typecheck, lint, test and conformance -- example / costume / papercraft all pass, plus new Playwright screenshots in ui/screenshots of the bat, the pumpkin and the witch hat manuals.
Commit: "feat(core,ui): real primitives and anchored placement for the manual".
```

## Phase 2: three sessions in parallel (after 1A, 1B and 1C are merged)

### 2A: Closet Necromancer (Spec, name it `closet-manual`)

```
Rework apps/closet-necromancer per #north-star.md. Keep the Necromancer chat voice, but the payoff is now the flat-pack manual rendered with ui/ManualView (candle-gold accent).
Add an instruct hook to packs/costume with real costume steps (e.g. "Hot-glue the brim to the crown").
Remove engine-speak (REPLAYED/SEEDED badges and hedging text); prices show provenance through ui/PriceInfo.
Flow: pick a sample photo or upload → confirm unsure parts → skill and budget → the manual. "Change a part" (own it, make it) updates the manual live. A Print button.
Each of the 4 samples must reach a manual in under 60 s of clicking. Keep npm run conformance -- costume passing and core unchanged.
```

### 2B: Paper Haunt (Spec, name it `paper-haunt`)

```
Turn apps/papercraft (Monster Papercraft) into Paper Haunt per #north-star.md (pumpkin accent, uses ui/).
Samples become Halloween paper decorations: bat, jack-o'-lantern, ghost, and keep one monster. Keep the drawing canvas.
Remove the kid-pricing focus: "in the box" lists card, glue, scissors and the printed sheets.
The manual is: print the sheets → cut → fold → glue, with one step per part from the engine's Manual, each showing the box diagram next to that part's net. Use packs/papercraft's instruct hook for folding text.
Keep the 3D preview, and fix the known glitch where made parts float when the body is bought.
Keep npm run conformance -- papercraft and the geometry/nets/sheets property tests passing.
```

### 2C: Skeleton Key library page (Spec, name it `library-site`)

```
Build apps/site, the Skeleton Key library and docs page, per #north-star.md. This is the landing page judges see first, so polish matters most here. Bone accent, uses ui/.
Sections:
1. Hero: "Turn a picture of anything into a flat-pack manual." with two buttons, Try it and Read the docs.
2. A live demo: pick a sample from packs/example, parts appear with confidence, then the manual builds step by step (ui/ManualView).
3. The 8 steps, each with a one-line explanation.
4. "Write a pack in ~50 lines": the real packs/example code with a copy button.
5. API reference for runPipeline, createSession, definePack, Pack, Manual and the instruct hook.
6. Conformance: the laws, plus a red-then-green example from docs/proof.
7. Two large cards linking to Closet Necromancer and Paper Haunt.
DX: add a "skeleton-key" import alias (tsconfig paths + vite alias) and use it in the examples. Add scripts/new-pack.mjs (npm run new-pack <id>), which scaffolds packs/<id> from packs/example and runs conformance.
Done = typecheck, lint and test pass, plus screenshots at desktop and mobile widths.
```

## Phase 3: two sessions in parallel

### 3A: Deploy and live reader (Vibe)

```
Deploy per #north-star.md. Update scripts/build-site.mjs so apps/site is at /, Closet Necromancer at /costume/ and Paper Haunt at /decor/.
Port server/reader-proxy.ts to a Vercel serverless function at api/read.ts: OPENROUTER_API_KEY from env only, a 4 MB image cap, a simple per-IP rate limit, and clear errors. The apps call /api/read for uploads. Samples must keep working if the API fails.
Add vercel.json. Run the build locally and check that every page loads with Playwright. Then tell me the exact vercel commands to run.
```

### 3B: Story, docs and Kiro write-up (Vibe)

```
Rewrite README.md, docs/START-HERE.md and docs/VIDEO-SCRIPT.md for the story in #north-star.md, and remove "Ossuarium".
Write docs/KIRO-WRITEUP.md answering each Devpost prompt (IDE/CLI/Crew, custom agents, hooks, spec-driven development vs vibe coding, steering, MCP, property-based testing, powers) with real file paths from .kiro/. Be honest about which parts were built in Kiro and which with other tools.
Write docs/DEVPOST.md: a tagline, what it does, who it's for, how it works, how we built it, challenges, what's next, and Built With.
Video script v2: under 2:50, app on screen within 10 s, exact click paths for both apps and the library page.
Update tech.md (the sourcing MCP is built) and tick the tasks.md boxes whose tests pass.
```

## Phase 4 (Vibe, in a fresh session)

```
Act as a Kiroween judge. Read #north-star.md and the Devpost criteria: Potential Impact, Technological Implementation (Kiro use), Design, Innovation, Presentation.
Open the built site with Playwright at desktop and mobile sizes. Click every sample flow in both apps and the library demo. List anything broken, confusing, slow or off-brand, worst first, then fix the top items.
Finish with npm run typecheck, lint, test and conformance all passing, then commit.
```
