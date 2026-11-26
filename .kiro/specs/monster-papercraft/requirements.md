# Requirements: monster-papercraft (app, classrooms)

## Introduction
A child draws a monster in the browser. A teacher or parent gets a printable paper net for each part, with cut lines, fold lines and glue tabs, plus a verdict: "Glues together · needs 3 sheets of A4 · about 35 min". Pack id `papercraft`.

It differs from the costume and kitchen apps in three ways that stress the skeleton:
- **User:** a teacher or parent plans; a child (age 5 and up) builds.
- **Verdict:** "can it be glued together, and how many sheets", not "cheapest". The solver's objective is *simplification* (how far the paper version drifts from the drawing), not money.
- **Adapter:** strokes drawn on an in-app canvas, read on the device, not a photo sent to a vision model.

Risks [H]: crude doodles reconstruct poorly; child privacy. Both are handled by design: the child labels parts while drawing (Requirement 2), and the app takes drawings only, never photos (Requirement 1).

## Glossary
- **Drawing**: strokes on the in-app canvas. Each stroke has a tool: a part brush (`body`, `head`, `horn`, `eye`, `arm`, `leg`, `wing`, `tail`) or the `pen` (face details).
- **Shape hint**: what a drawn part looks like: `blocky`, `round`, `pointy` or `thin`.
- **Net**: a flat piece of paper that folds into one part: faces, fold edges, cut edges, glue tabs.
- **Sheet**: one A4 page, 210 × 297 mm, printable area 190 × 277 mm.
- **Age band**: the teacher's pick, mapped to skill 1–5.

## Requirement 1: Child privacy
**User story:** As a teacher, I want to be sure no picture of a child can enter the app, so that I can use it in class without a consent form.
1. The app SHALL take input only from its drawing canvas and from seeded sample drawings.
2. The app SHALL NOT request camera or microphone access and SHALL NOT offer a file or photo upload. The only network call allowed is the AI reader (engine-core 11), which is off by default, is switched on by the teacher, and sends only an image rendered from the canvas strokes (it cannot contain a photo).
3. The draw screen SHALL show "Drawings only. This page never uses the camera." plus, depending on the switch, "Your drawing stays on this device." or "Your drawing (never a photo) is read by an AI to help build the model."
4. A test SHALL fail the build if app or pack source references `getUserMedia`, `capture=`, `type="file"`, `XMLHttpRequest` or `WebSocket`, or references `fetch(` anywhere except the one file that implements the AI reader's model call.

## Requirement 2: Labelled drawing (the adapter)
**User story:** As a child, I want to pick a "horn" crayon and draw horns, so that the app knows they are horns even if my drawing is wobbly.
1. WHEN strokes are drawn with a part brush THEN the adapter SHALL group strokes of the same brush into parts as Requirement 9.1 says: a stroke joins another when it starts where that one stopped (within 0.6% of the canvas diagonal) or colours it in.
2. Each part SHALL carry its bounding box, its outline (convex hull), a shape hint, and a confidence from 0 to 1 for that hint.
3. WHEN a part's confidence is below 0.6 THEN it SHALL be shown faded with a "?" and SHALL need confirming before planning (engine-core 1.2, 2.2).
4. `pen` strokes SHALL become face art on the part whose box they overlap most (the smaller part on a tie, else the body), and SHALL be printed on that part's front face.
5. IF the drawing has no `body` part THEN the app SHALL say "Draw a body first" and SHALL NOT plan.
6. The adapter SHALL be a pure function of the drawing, so the same drawing always gives the same parts.

## Requirement 3: Options per part
1. Each part SHALL get 2 to 4 options from these tiers: `fold` (a 3D net), `flat` (a stand-up cut-out with one glue tab), `skip` (leave it off).
2. `fold` shapes SHALL be: box (skill 1), square pyramid (skill 2), triangular prism (skill 2), hexagonal prism (skill 3).
3. The `body` part SHALL NOT offer `skip`.
4. An option's cost SHALL be simplification points: 0 when its shape matches the part's shape hint (`blocky`→box, `round`→hexagonal prism, `pointy`→pyramid, `thin`→flat), more when it does not (a `round` part costs 3 flat, which keeps its curve, and 4 as a box, which loses it), plus the growth of Requirement 3.6, and 10 for `skip`.
5. An option's minutes SHALL be estimated from its net (cut length and glue tabs) and labelled "estimated".
6. WHEN a face of a fold net is shorter than the age band's minimum (skill 1: 25 mm, 2: 20 mm, 3: 15 mm, 4: 10 mm, 5: 6 mm) along its longer side THEN the net SHALL grow until no face is, as Requirement 9.4 says, and the option SHALL cost 2·log₂(growth) more simplification points, rounded. A face long in one direction can still be held and creased, so only a face short both ways is too small.
7. WHEN an option's net does not fit the printable area of one sheet THEN the option SHALL be excluded with the reason "too big for one sheet; pick a smaller monster", so the solver falls back to a shape that fits.

## Requirement 4: The verdict ("Will it glue together?")
**User story:** As a teacher, I want one line that says whether the class can build it and how much paper to print, so that I can plan the lesson.
1. For every net, each 3D edge SHALL appear either as one fold edge or as two cut edges, exactly one of which carries a glue tab.
2. No two faces or tabs within a net SHALL overlap.
3. Every net SHALL fit the printable area of one sheet.
4. Every part other than the body SHALL have a glue tab or face that attaches it to another part.
5. The nets SHALL be packed onto sheets with no overlaps, and the verdict SHALL state the sheet count: "needs N sheets of A4".
6. IF any of 4.1–4.4 fails, or the sheet count exceeds the teacher's sheet limit, THEN the verdict SHALL be "Won't glue yet" with one reason per failure.

## Requirement 5: Teacher controls
1. The teacher SHALL set age band (5–6, 7–8, 9–10, 11+, adult helper), lesson length (10–90 minutes), monster height (10, 15 or 20 cm) and a sheet limit (1–10).
2. WHEN lesson length changes THEN the plan SHALL update by querying the frontier, without re-solving.
3. Across the lesson-length range on each seeded drawing, at least 3 parts SHALL change tier.

## Requirement 6: Printable sheets
1. Each sheet SHALL be an A4 page with cut lines solid, fold lines dashed, glue tabs shaded and marked "glue", and a letter pair joining each tab to its mate edge.
2. Each net SHALL be labelled with its part name, and face art SHALL appear on the front face.
3. The plan SHALL print with the browser's print dialog at 100% scale, and SHALL also export as JSON (engine-core 8.2).
4. The first sheet SHALL list build steps in assembly order (body first), each with its age band and minutes.

## Requirement 7: Seeded monsters
1. The pack SHALL ship at least 3 original sample drawings (no trademarked characters), each labelled "seeded" in the UI.
2. Each sample SHALL plan to a verdict of "Glues together" at its stated settings.

## Requirement 8: 3D paper preview
**User story:** As a child, I want to see my monster as a folded paper model before we print, so that I know what I'm making and get excited to build it.
1. WHEN a plan is shown (after Check) THEN the app SHALL show a 3D preview of the folded monster: one paper solid per chosen part, placed where the child drew it.
2. Each solid SHALL be the shape its option folds into (box, pyramid, triangular prism, hexagonal prism, or a flat stand-up card), sized from its net, so that the solid's total face area equals the net's total face area (tabs excluded).
3. Skipped parts SHALL NOT appear. Face art SHALL appear on the front face of its part.
4. WHEN the lesson length, age band or height changes THEN the preview SHALL update to the new plan.
5. The preview SHALL rotate when dragged, and turn slowly on its own unless the user prefers reduced motion.
6. The preview SHALL be drawn on the device with no 3D library that can load files over the network (Req 1.2 still holds).

## Requirement 9: Faithful reconstruction (revision 3)
**User story:** As a child, I want the paper monster to look like my drawing, with every part I drew, so that it is still my monster.
1. Each closed loop or connected scribble of one crayon SHALL be one part; strokes of one crayon that do not touch SHALL be separate parts, however close.
2. The Draw screen SHALL ask once "Is your monster looking at you, or walking sideways?" (front or side view).
3. Monster height SHALL be the height of the whole drawn monster, not of the body.
4. A part smaller than the age band's minimum SHALL be enlarged to the minimum, not excluded: its depth, which the drawing does not show, grows first, then its drawn outline, keeping its shape. Flat cut-outs SHALL follow the drawn outline (straight-edge minimums apply to tabs and folds, not to cut curves); a cut-out on its parent's front or back lies flat on it and needs no tab.
5. Elongated parts SHALL follow the drawn long axis; pointed parts SHALL point away from their parent.
6. In a front view, a `round` outline SHALL be read as a front face (a hexagonal prism whose hexagon faces the viewer). In a side view, the drawn shape is the side profile, depth comes from the category default, and parts drawn once on the near side (legs, arms, wings, horns, ears) SHALL default to 2 mirrored copies.
7. Each part SHALL glue to its parent on its stated side, with the net's attach face facing the parent, and the build step SHALL name the parent ("glue the horn to the top of the head").
8. The `evals/reconstruct` suite SHALL pass every case: part counts, no forced losses, every solid joined to its parent within 2 mm and not buried in it, left/right order, mirror twins equal, long axes within 15° of the drawing, front silhouette IoU ≥ 0.8, model height within 5% of the setting, and the model stands.

## Requirement 10: Materials and shopping (revision 5)
1. Each part's pointer SHALL list its materials (for example "0.4 sheet of 160 gsm A4 cardstock, glue stick"), and the plan SHALL show one combined list scaled to the class size the teacher enters.
2. Live shopping links SHALL appear only on the teacher's plan and print views, behind the same teacher switch as the AI reader, and only material names and the country are sent. Screens a child uses SHALL NOT show shop links.
3. With the switch off, the teacher view SHALL show seeded listings and search links only.
