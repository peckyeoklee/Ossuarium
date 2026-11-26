# Reconstruction eval baseline

This file records what the drawing-to-paper pipeline builds from 16 hard drawings, before any fix. The pipeline is the stroke adapter, the plan, and `previewSolids`. Revision 1 scored five checks on `skeleton-papercraft` at dda9caa, whose pipeline code is the same as at 2e728de. Revision 2, at the end of this file, scores all of Requirement 9.8 on the pipeline at 1bd1ae2.

- To rerun, use `npm run eval:reconstruct`. It writes `out/`, prints the tables, and ends with one summary line, such as `PASS 0/16 cases (all checks, 10 cm) · checks 359/768`. It exits 0.
- To gate on it, use `npm run eval:reconstruct -- --strict`. It exits 1 while any check fails at any of the three heights.
- To refresh the screenshots in `baseline/`, run `npx --yes tsx evals/reconstruct/run.ts --baseline`.
- Each drawing goes through the app's own reducer, `solve`, and `pickLesson`, the same calls the app makes. Unsure parts are confirmed as read. The settings are the app's defaults for a new drawing: ages 7 to 8, 4 sheets, a 40-minute lesson, and 10 cm. Each drawing also runs at 15 cm and 20 cm.
- Each case's `expect` in `cases/*.ts` says what a modeller would build. `criteria.ts` holds the checks. Revision 1 had these five:
  - **Solids per category.** Each category has the number of solids in `expect.solids`.
  - **No silent drop.** Every drawn part is built, or left off for a reason the plan shows. Accepted reasons are faces too small, too big for a sheet, over the lesson time, and above the age band.
  - **Connected to body.** Every solid reaches a body solid through solids that touch within 1 mm. The distances come from the solids' faces.
  - **Left/right order.** The solids of the listed categories run left to right in the listed order.
  - **Attachments.** A part touches its host within 1 mm, on the expected side.

## Revision 1 score

Each cell reads P for pass or F for fail, at 10 / 15 / 20 cm. The first height is the app's default.

| case | solids per category | no silent drop | connected to body | left/right order | attachments | all |
| --- | --- | --- | --- | --- | --- | --- |
| own-drawing | F F F | F F F | P P P | F F F | F F F | F F F |
| legs-close | F F F | F F F | P P P | F F F | F F F | F F F |
| two-arms | F F P | P P P | P P P | F F P | F F P | F F P |
| one-arm | P P P | P P P | P P P | P P P | P P P | P P P |
| tiny-horns | F F F | P P P | P P P | F F F | F F F | F F F |
| eyes-in-head | F F P | P P P | P P P | F F P | F F P | F F P |
| mouth-art | F F P | P P P | P P P | F F P | F F P | F F P |
| head-overlap | F P P | P P P | P P P | F P P | F P P | F P P |
| tail-behind | F F P | P P P | P P P | F F P | F F F | F F F |
| floating-parts | F F P | P P P | P P P | F F P | F F P | F F P |
| bat-wings | F P F | P P P | P P P | F P F | F P F | F P F |
| side-lizard | F F F | P F F | P F F | P F F | F F F | F F F |
| side-dog | F F F | F F F | P F F | P F F | F F F | F F F |
| tiny-corner | F F F | F F F | P P P | F F F | F F F | F F F |
| huge | F F P | P P P | P P P | F F P | F F P | F F P |
| scribble-body | F F P | P P P | P P P | F F P | F F P | F F P |

Score: 118/240 checks pass (49%). Cases passing every check at default settings: 1/16.

<details><summary>Every failing check</summary>

- own-drawing @ 10 cm, solids per category: horn 0/2; leg 1/2
- own-drawing @ 15 cm, solids per category: leg 1/2
- own-drawing @ 20 cm, solids per category: leg 1/2
- own-drawing @ 10 cm, no silent drop: leg: drew 2, read 1, built 1, left off with a reason 0
- own-drawing @ 15 cm, no silent drop: leg: drew 2, read 1, built 1, left off with a reason 0
- own-drawing @ 20 cm, no silent drop: leg: drew 2, read 1, built 1, left off with a reason 0
- own-drawing @ 10 cm, left/right order: want horn head horn, got head; want leg leg, got leg
- own-drawing @ 15 cm, left/right order: want leg leg, got leg
- own-drawing @ 20 cm, left/right order: want leg leg, got leg
- own-drawing @ 10 cm, attachments: horn on head top 0/2; leg on body bottom 1/2
- own-drawing @ 15 cm, attachments: leg on body bottom 1/2
- own-drawing @ 20 cm, attachments: leg on body bottom 1/2
- legs-close @ 10 cm, solids per category: arm 0/2; leg 1/2
- legs-close @ 15 cm, solids per category: arm 1/2; leg 1/2
- legs-close @ 20 cm, solids per category: leg 1/2
- legs-close @ 10 cm, no silent drop: leg: drew 2, read 1, built 1, left off with a reason 0
- legs-close @ 15 cm, no silent drop: leg: drew 2, read 1, built 1, left off with a reason 0
- legs-close @ 20 cm, no silent drop: leg: drew 2, read 1, built 1, left off with a reason 0
- legs-close @ 10 cm, left/right order: want arm body arm, got body; want leg leg, got leg
- legs-close @ 15 cm, left/right order: want arm body arm, got arm body; want leg leg, got leg
- legs-close @ 20 cm, left/right order: want leg leg, got leg
- legs-close @ 10 cm, attachments: arm on body left 0/1; arm on body right 0/1; leg on body bottom 1/2
- legs-close @ 15 cm, attachments: arm on body right 0/1; leg on body bottom 1/2
- legs-close @ 20 cm, attachments: leg on body bottom 1/2
- two-arms @ 10 cm, solids per category: arm 1/2; leg 1/2
- two-arms @ 15 cm, solids per category: arm 1/2
- two-arms @ 10 cm, left/right order: want arm body arm, got arm body; want leg leg, got leg
- two-arms @ 15 cm, left/right order: want arm body arm, got body arm
- two-arms @ 10 cm, attachments: arm on body right 0/1; leg on body bottom 1/2
- two-arms @ 15 cm, attachments: arm on body left 0/1
- tiny-horns @ 10 cm, solids per category: horn 0/2; leg 0/2
- tiny-horns @ 15 cm, solids per category: horn 0/2
- tiny-horns @ 20 cm, solids per category: horn 0/2
- tiny-horns @ 10 cm, left/right order: want horn head horn, got head; want leg leg, got nothing
- tiny-horns @ 15 cm, left/right order: want horn head horn, got head
- tiny-horns @ 20 cm, left/right order: want horn head horn, got head
- tiny-horns @ 10 cm, attachments: horn on head top 0/2; leg on body bottom 0/2
- tiny-horns @ 15 cm, attachments: horn on head top 0/2
- tiny-horns @ 20 cm, attachments: horn on head top 0/2
- eyes-in-head @ 10 cm, solids per category: eye 0/2; leg 0/2
- eyes-in-head @ 15 cm, solids per category: eye 0/2
- eyes-in-head @ 10 cm, left/right order: want eye head eye, got head; want leg leg, got nothing
- eyes-in-head @ 15 cm, left/right order: want eye head eye, got head
- eyes-in-head @ 10 cm, attachments: eye on head front 0/2; leg on body bottom 0/2
- eyes-in-head @ 15 cm, attachments: eye on head front 0/2
- mouth-art @ 10 cm, solids per category: arm 0/2; leg 0/2
- mouth-art @ 15 cm, solids per category: arm 0/2
- mouth-art @ 10 cm, left/right order: want arm body arm, got body; want leg leg, got nothing
- mouth-art @ 15 cm, left/right order: want arm body arm, got body
- mouth-art @ 10 cm, attachments: arm on body left 0/1; arm on body right 0/1; leg on body bottom 0/2
- mouth-art @ 15 cm, attachments: arm on body left 0/1; arm on body right 0/1
- head-overlap @ 10 cm, solids per category: leg 1/2
- head-overlap @ 10 cm, left/right order: want leg leg, got leg
- head-overlap @ 10 cm, attachments: leg on body bottom 1/2
- tail-behind @ 10 cm, solids per category: leg 0/2
- tail-behind @ 15 cm, solids per category: leg 1/2
- tail-behind @ 10 cm, left/right order: want leg leg, got nothing
- tail-behind @ 15 cm, left/right order: want leg leg, got leg
- tail-behind @ 10 cm, attachments: tail on body back 0/1; leg on body bottom 0/2
- tail-behind @ 15 cm, attachments: tail on body back 0/1; leg on body bottom 1/2
- tail-behind @ 20 cm, attachments: tail on body back 0/1
- floating-parts @ 10 cm, solids per category: horn 0/1
- floating-parts @ 15 cm, solids per category: horn 0/1
- floating-parts @ 10 cm, left/right order: want head horn, got head
- floating-parts @ 15 cm, left/right order: want head horn, got head
- floating-parts @ 10 cm, attachments: arm on body right 0/1; horn on head top 0/1
- floating-parts @ 15 cm, attachments: arm on body right 0/1; horn on head top 0/1
- bat-wings @ 10 cm, solids per category: leg 0/2
- bat-wings @ 20 cm, solids per category: wing 0/2
- bat-wings @ 10 cm, left/right order: want leg leg, got nothing
- bat-wings @ 20 cm, left/right order: want wing body wing, got body
- bat-wings @ 10 cm, attachments: leg on body bottom 0/2
- bat-wings @ 20 cm, attachments: wing on body left 0/1; wing on body right 0/1
- side-lizard @ 10 cm, solids per category: leg 2/4
- side-lizard @ 15 cm, solids per category: no model: infeasible (no option for Body at skill 2)
- side-lizard @ 20 cm, solids per category: no model: infeasible (no option for Body at skill 2)
- side-lizard @ 15 cm, no silent drop: no model: infeasible (no option for Body at skill 2)
- side-lizard @ 20 cm, no silent drop: no model: infeasible (no option for Body at skill 2)
- side-lizard @ 15 cm, connected to body: no model: infeasible (no option for Body at skill 2)
- side-lizard @ 20 cm, connected to body: no model: infeasible (no option for Body at skill 2)
- side-lizard @ 15 cm, left/right order: no model: infeasible (no option for Body at skill 2)
- side-lizard @ 20 cm, left/right order: no model: infeasible (no option for Body at skill 2)
- side-lizard @ 10 cm, attachments: leg on body bottom 2/4
- side-lizard @ 15 cm, attachments: no model: infeasible (no option for Body at skill 2)
- side-lizard @ 20 cm, attachments: no model: infeasible (no option for Body at skill 2)
- side-dog @ 10 cm, solids per category: leg 2/4
- side-dog @ 15 cm, solids per category: no model: infeasible (no option for Body at skill 2)
- side-dog @ 20 cm, solids per category: no model: infeasible (no option for Body at skill 2)
- side-dog @ 10 cm, no silent drop: leg: drew 4, read 2, built 2, left off with a reason 0
- side-dog @ 15 cm, no silent drop: no model: infeasible (no option for Body at skill 2)
- side-dog @ 20 cm, no silent drop: no model: infeasible (no option for Body at skill 2)
- side-dog @ 15 cm, connected to body: no model: infeasible (no option for Body at skill 2)
- side-dog @ 20 cm, connected to body: no model: infeasible (no option for Body at skill 2)
- side-dog @ 15 cm, left/right order: no model: infeasible (no option for Body at skill 2)
- side-dog @ 20 cm, left/right order: no model: infeasible (no option for Body at skill 2)
- side-dog @ 10 cm, attachments: leg on body bottom 2/4
- side-dog @ 15 cm, attachments: no model: infeasible (no option for Body at skill 2)
- side-dog @ 20 cm, attachments: no model: infeasible (no option for Body at skill 2)
- tiny-corner @ 10 cm, solids per category: arm 0/2; leg 1/2; eye 0/2
- tiny-corner @ 15 cm, solids per category: arm 1/2; leg 1/2; eye 0/2
- tiny-corner @ 20 cm, solids per category: leg 1/2; eye 1/2
- tiny-corner @ 10 cm, no silent drop: leg: drew 2, read 1, built 1, left off with a reason 0; eye: drew 2, read 1, built 0, left off with a reason 1
- tiny-corner @ 15 cm, no silent drop: leg: drew 2, read 1, built 1, left off with a reason 0; eye: drew 2, read 1, built 0, left off with a reason 1
- tiny-corner @ 20 cm, no silent drop: leg: drew 2, read 1, built 1, left off with a reason 0; eye: drew 2, read 1, built 1, left off with a reason 0
- tiny-corner @ 10 cm, left/right order: want arm body arm, got body; want eye head eye, got head; want leg leg, got leg
- tiny-corner @ 15 cm, left/right order: want arm body arm, got body arm; want eye head eye, got head; want leg leg, got leg
- tiny-corner @ 20 cm, left/right order: want eye head eye, got eye head; want leg leg, got leg
- tiny-corner @ 10 cm, attachments: arm on body left 0/1; arm on body right 0/1; leg on body bottom 1/2; eye on head front 0/2
- tiny-corner @ 15 cm, attachments: arm on body left 0/1; leg on body bottom 1/2; eye on head front 0/2
- tiny-corner @ 20 cm, attachments: leg on body bottom 1/2; eye on head front 1/2
- huge @ 10 cm, solids per category: horn 0/2; arm 0/2
- huge @ 15 cm, solids per category: horn 0/2
- huge @ 10 cm, left/right order: want arm body arm, got body; want horn head horn, got head
- huge @ 15 cm, left/right order: want horn head horn, got head
- huge @ 10 cm, attachments: horn on head top 0/2; arm on body left 0/1; arm on body right 0/1
- huge @ 15 cm, attachments: horn on head top 0/2
- scribble-body @ 10 cm, solids per category: arm 0/2; leg 0/2
- scribble-body @ 15 cm, solids per category: arm 0/2
- scribble-body @ 10 cm, left/right order: want arm body arm, got body; want leg leg, got nothing
- scribble-body @ 15 cm, left/right order: want arm body arm, got body
- scribble-body @ 10 cm, attachments: arm on body left 0/1; arm on body right 0/1; leg on body bottom 0/2
- scribble-body @ 15 cm, attachments: arm on body left 0/1; arm on body right 0/1

</details>

## What the contact sheets show

Each sheet in `baseline/` holds four cases: `contact-1.png` has cases 01 to 04, `contact-2.png` has 05 to 08, `contact-3.png` has 09 to 12, and `contact-4.png` has 13 to 16.

Each card shows the drawing with the parts the adapter read as dashed boxes. Next to it are the 10 cm model from the front, at three-quarter and from the right side, then three-quarter views at 15 and 20 cm. A flat cut-out is a zero-thickness card, so it vanishes in the side view.

Unless a line says otherwise, it describes the default 10 cm model.

- **01 own-drawing.** Both horns are missing. The two legs are one wide box. The arm is a slanted sliver of card, not the drawn rectangle. The round head is a box. At 15 and 20 cm the horns appear, but the legs stay one block.
- **02 legs-close.** Both arms are missing. The two legs are one wide box. The body is a flat card, so from the side the head and the leg float with nothing between them.
- **03 two-arms.** The raised left arm is a cube bigger than the head. The straight right arm is missing. One leg is a thin triangle spike and the other is missing.
- **04 one-arm.** It passes every check. Even so, the slanted waving arm is a cube taller than the head, standing off the shoulder. Both rectangular legs are thin triangle spikes.
- **05 tiny-horns.** There are no horns at any height. There are no legs at 10 cm. The round head is a box.
- **06 eyes-in-head.** There are no eyes at 10 or 15 cm, and their pupils go with them. There are no legs at 10 cm. The eyes appear only at 20 cm.
- **07 mouth-art.** The brows, eyes and toothy grin are on the head box. The tongue is printed on the body below the chin instead. There are no arms or legs at 10 cm.
- **08 head-overlap.** The head sits on top of the body. One leg is a triangle under the left half and the other leg is missing.
- **09 tail-behind.** The curled tail is a long box, its bounding rectangle. It sits in front of the body's lower right and covers it, and the curl is gone. There are no legs.
- **10 floating-parts.** The floating arm is a triangle glued to the side of the head, not the body. The floating horn is missing at 10 and 15 cm.
- **11 bat-wings.** The wings lose their scalloped edges and become convex flat outlines. There are no legs at 10 cm. At 20 cm both wings are missing.
- **12 side-lizard.** It is built as a flat front-view silhouette with two legs, not four. Every part except one leg is a flat card, so the side view shows a single leg box. At 15 and 20 cm there is no model, because the body has no option at skill 2.
- **13 side-dog.** Each pair of legs is merged into one fat flat leg, so there are 2 legs, not 4. Every part is a flat card, so the side view is empty. There is no model at 15 and 20 cm.
- **14 tiny-corner.** The two legs are merged into one wide flat leg. The two eyes are merged into one, which is left off. Both arms are missing. The round head is a tilted pentagon. The whole model is flat, so the side view is empty.
- **15 huge.** The horns and arms are missing at 10 cm, though the drawing fills the paper. The body is a flat card.
- **16 scribble-body.** There are no arms or legs at 10 cm. The scribble itself leaves no visible mark on the model.

## What revision 1 did not see

Revision 2 scores the first two. The third still holds.

- Part shape is not checked. Case 04 passes while its arm is a cube and its legs are triangles.
- Two things are recorded in `expect` but not scored yet: where pen art lands (`art`), and near/far leg pairs in side views (`acrossDepth`). Case 07's tongue on the body and the side views' missing far legs show only in the pictures. Case 12's missing far legs are also caught by the leg count.
- The checks are not independent. A missing solid also fails left/right order and attachments.

## Revision 2 checks

Revision 2 scores every item of Requirement 9.8 of `.kiro/specs/monster-papercraft/requirements.md`. The run is on `skeleton-papercraft` at ebeadd8, whose pipeline code is the same as at 1bd1ae2. That pipeline builds the same solids as revision 1's on all 48 runs (measured by comparing each run's solids, choices and stage with a rerun at 1b388fd). The verdicts differ: where the plan forces a part off, the headline is now "Not every part can be made". The sheets in `baseline/` were redrawn on this run, and the notes in "What the contact sheets show" still describe them.

### How the walk changed

- The walk still answers which way the monster faces with the case's own view. A second walk at 10 cm leaves the view as the adapter assumed it and records what the Check screen asks. That is recorded, not scored.
- Each run now records the plan's view, joints and lost parts. Each solid gets its own id, so a mirrored copy of one part keeps its own contacts.
- The eval finds the drawn parts itself, by Requirement 9.1's rule. Each closed loop or scribble of one crayon is a part. Strokes of one crayon join only when the crayon was lifted and put back where it stopped, or when one colours in the other's outline. `drawn.ts` throws when its count differs from a case's `expect.drawn`, so this ground truth cannot drift. A solid is matched to the drawn part of its category whose box overlaps the box the adapter read the most.
- Cases gained three `expect` fields. `twins` names the mirrored pairs, and replaces `acrossDepth`. `depth` names parts that sit in front of or behind the body. `drawnAs` says which categories were drawn as a plain rectangle or oval.

### The eleven new checks

Model axes are x right, y up and z towards the viewer. The drawing is the model's x-y plane in both views, so in a side view that plane is the monster's side.

- **No forced losses.** The plan's `lost` list has no part marked `forced`. When it has one, the detail also says if the verdict still reads ok.
- **Joined to parent.** Every solid of a non-root part is within 2 mm of a solid of the parent its plan joint names. A built part with no joint fails. Attachments still checks the parent the case expects.
- **Not buried.** No solid's centre (the mean of its corners) lies inside another closed solid, and no two solids overlap by more than 2 mm. The overlap is the smallest push that separates them, over both solids' face normals, their edges' in-plane normals and every edge-edge cross.
- **Mirror twins equal.** Each pair in `twins` was built with the same option, and its geometry matches within 1 mm once each solid is centred on its own box and one is mirrored. A front view pairs the outermost left solid with the outermost right one and mirrors across x. A side view pairs neighbours in x and mirrors across z.
- **Long axes.** Every solid whose drawn part is at least 2:1 has a long axis within 15° of the drawn one. Both axes come from the filled shape's second moments, the drawn part's from its strokes and the solid's from its faces flattened onto x-y. A solid flatter than 1.5:1 has no axis and fails.
- **Silhouette.** The model's faces flattened onto x-y cover the filled drawn strokes at IoU 0.8 or more. The model is scaled to the drawing's height and centred on it. This check alone passes an all-flat model, so stands, depth and twins have to catch that.
- **Height.** The model is within 5% of the chosen height, from its lowest point to its highest.
- **Stands.** The model stands on two or more patches, or on one patch at least 15 mm deep. A corner within 2 mm of the lowest point touches the table, and feet within 1 mm of each other are one patch. The centre of mass of the paper falls inside the hull of the patches, where each face weighs its area and a flat card counts once. A line of flat cards has a hull with no area, so it fails.
- **Front/back depth.** Each solid named in `depth` has its centre behind the body's centre plane (back) or in front of it (front). In a side view, each twin pair has one copy on each side of that plane, at depths that match within 1 mm.
- **Plausible shapes.** A part drawn as a rectangle is not built with a 3-cornered outline, such as a pyramid or a triangle card. A part drawn as an oval has at least 5 corners from the front, so a box or an upright hexagon prism fails. A corner is a turn of at least 8° in the outline's hull. A flat solid's outline matches its drawn part's hull at IoU 0.85 or more, once both are centred and scaled to the same area.
- **Pen art placed.** Each category carries exactly the pen strokes `expect.art` gives it and no others. Every solid with art has it on a face whose outward normal points towards the viewer (z at least 0.7).

`criteria.test.ts` builds a small model by hand that passes all eleven checks. For each check, a broken version of that model fails it, and so does a run with no model.

### Score

Each cell reads P for pass or F for fail, at 10 / 15 / 20 cm. The first height is the app's default.

| case | solids per category | no silent drop | connected to body | left/right order | attachments | no forced losses | joined to parent | not buried | mirror twins equal | long axes | silhouette | height | stands | front/back depth | plausible shapes | pen art placed | all |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| own-drawing | F F F | F F F | P P P | F F F | F F F | F P P | P F F | P P P | F F F | P P P | F P P | F F F | P P F | P P P | F P F | P P P | F F F |
| legs-close | F F F | F F F | P P P | F F F | F F F | F F P | P P P | P F F | F F F | F F F | P F P | F F F | P F F | P P P | F F F | P P P | F F F |
| two-arms | F F P | P P P | P P P | F F P | F F P | F P P | P P P | F F F | F F F | F P P | F F P | F F F | F F F | P P P | F P F | P P P | F F F |
| one-arm | P P P | P P P | P P P | P P P | P P P | P P P | P P P | P P P | F F F | F P P | F P P | F F F | F F F | P P P | F F P | P P P | F F F |
| tiny-horns | F F F | P P P | P P P | F F F | F F F | F F F | P P P | F P P | F F F | P P P | F P P | F F F | F F F | P P P | F P P | P P P | F F F |
| eyes-in-head | F F P | P P P | P P P | F F P | F F P | F F P | P P P | P F F | F F F | P P P | F P P | F F F | F P P | P P P | F P F | F F P | F F F |
| mouth-art | F F P | P P P | P P P | F F P | F F P | F F P | P P P | F P F | F F F | P P P | F P P | F F F | F F F | P P P | F P P | F F F | F F F |
| head-overlap | F P P | P P P | P P P | F P P | F P P | F P P | P P P | F F F | F F F | P P P | P P P | F F F | F F F | P P P | F P P | P P P | F F F |
| tail-behind | F F P | P P P | P P P | F F P | F F F | F F P | P P P | F F P | F F F | F P P | F F P | F F F | F F F | F F F | F F P | P P P | F F F |
| floating-parts | F F P | P P P | P P P | F F P | F F P | F F P | F F F | P F F | F F F | P P P | F F F | F F F | P F F | P P P | F F P | P P P | F F F |
| bat-wings | F P F | P P P | P P P | F P F | F P F | F P F | P P P | P P P | F F F | P P P | F P F | F F F | F P F | F F P | F F P | P P P | F F F |
| side-lizard | F F F | P F F | P F F | P F F | F F F | P F F | P F F | F F F | F F F | P F F | P F F | F F F | P F F | F F F | F F F | P F F | F F F |
| side-dog | F F F | F F F | P F F | P F F | F F F | P F F | P F F | P F F | F F F | P F F | P F F | F F F | F F F | F F F | F F F | P F F | F F F |
| tiny-corner | F F F | F F F | P P P | F F F | F F F | F F P | P P P | P P P | F F F | F F F | F F P | F F F | F F F | P P P | F F F | P P P | F F F |
| huge | F F P | P P P | P P P | F F P | F F P | F F P | P P F | P F F | F F F | P P P | P P P | F F F | F P F | P P P | F P P | P P P | F F F |
| scribble-body | F F P | P P P | P P P | F F P | F F P | F F P | P P P | F F F | F F F | P P P | F P P | F F F | F F F | P P P | F F P | P P P | F F F |

Score: 359/768 checks pass (47%). No case passes every check at any height. The five revision 1 checks still score 118/240.

`PASS 0/16 cases (all checks, 10 cm) · checks 359/768`

| check | cases passing at 10 cm | runs failing, of 48 |
| --- | --- | --- |
| solids per category | 1/16 | 35 |
| no silent drop | 12/16 | 14 |
| connected to body | 16/16 | 4 |
| left/right order | 3/16 | 33 |
| attachments | 1/16 | 36 |
| no forced losses | 3/16 | 28 |
| joined to parent | 15/16 | 10 |
| not buried | 9/16 | 27 |
| mirror twins equal | 0/16 | 48 |
| long axes | 11/16 | 13 |
| silhouette | 5/16 | 22 |
| height | 0/16 | 48 |
| stands | 4/16 | 39 |
| front/back depth | 12/16 | 11 |
| plausible shapes | 0/16 | 32 |
| pen art placed | 14/16 | 9 |

What the new checks find:

- **Height** fails all 48 runs. The pipeline scales the body, not the whole monster, to the chosen height, so the model comes out 1.35 to 2.47 times too tall (178.7 mm for 100 mm in case 01). The 4 side-view runs at 15 and 20 cm have no model.
- **Mirror twins** fail all 48 runs. Twins are missing or merged into one solid, or built unequal: case 04's legs are two triangle cards that differ by 18.9 mm once mirrored.
- **Stands** fails 39 runs. In 17 the model stands on one flat card with no depth. In 18 it stands on one box leg, because its twin ends 2.3 to 9.9 mm higher or is left off, and the centre of mass falls outside that foot. The other 4 have no model.
- **Plausible shapes** fails every case at 10 cm. Round heads are boxes from the front, rectangle legs and arms are cut as triangles, and flat cut-outs miss their drawn outline.
- **Not buried** fails 27 runs. Box heads, arms, legs and tails pass through flat body cards, by up to 20.1 mm (case 09's tail at 10 cm).
- **No forced losses** fails 28 runs. In 24, legs, horns, arms or eyes are left off because every way to make them was ruled out, with faces too small for the age band or too big for a sheet. The other 4 have no model.

With nobody answering which way the monster faces, the adapter assumes the front view at confidence 0.5 in all 16 cases. So the Check screen asks the view question every time, and the walk stops there. That is also true of the two side views, so the app never builds a side-view drawing as a front view without asking.

<details><summary>Failures of the new checks at 10 cm</summary>

- own-drawing @ 10 cm, no forced losses: horn-1 forced off (Fold a pyramid: faces too small for this age; make the monster bigger, Fold a triangle prism: faces too small for this age; make the monster bigger, Flat cut-out: faces too small for this age; make the monster bigger); horn-2 forced off (Fold a pyramid: faces too small for this age; make the monster bigger, Fold a triangle prism: faces too small for this age; make the monster bigger, Flat cut-out: faces too small for this age; make the monster bigger)
- own-drawing @ 10 cm, mirror twins equal: horn: 0 solids for 1 mirrored pairs; leg: 1 solids for 1 mirrored pairs
- own-drawing @ 10 cm, silhouette: IoU 0.65
- own-drawing @ 10 cm, height: 178.7 mm tall for 100 mm
- own-drawing @ 10 cm, plausible shapes: head-1: drawn as an oval, built as a 4-cornered box; arm-1: flat outline matches its drawn hull at IoU 0.65
- legs-close @ 10 cm, no forced losses: arm-1 forced off (Fold a box: faces too small for this age; make the monster bigger, Fold a hexagon prism: faces too small for this age; make the monster bigger, Flat cut-out: faces too small for this age; make the monster bigger); arm-2 forced off (Fold a box: faces too small for this age; make the monster bigger, Fold a hexagon prism: faces too small for this age; make the monster bigger, Flat cut-out: faces too small for this age; make the monster bigger)
- legs-close @ 10 cm, mirror twins equal: arm: 0 solids for 1 mirrored pairs; leg: 1 solids for 1 mirrored pairs
- legs-close @ 10 cm, long axes: leg-1: drawn 2.9:1 at 92°, built 1.2:1
- legs-close @ 10 cm, height: 196.4 mm tall for 100 mm
- legs-close @ 10 cm, plausible shapes: head-1: drawn as an oval, built as a 4-cornered box
- two-arms @ 10 cm, no forced losses: arm-2 forced off (Fold a box: faces too small for this age; make the monster bigger, Fold a hexagon prism: faces too small for this age; make the monster bigger, Flat cut-out: faces too small for this age; make the monster bigger); leg-2 forced off (Fold a box: faces too small for this age; make the monster bigger, Fold a hexagon prism: faces too small for this age; make the monster bigger, Flat cut-out: faces too small for this age; make the monster bigger)
- two-arms @ 10 cm, not buried: body-1 and arm-1 overlap by 5.88 mm
- two-arms @ 10 cm, mirror twins equal: leg: 1 solids for 1 mirrored pairs
- two-arms @ 10 cm, long axes: arm-1: drawn 5.2:1 at 43°, built 1.0:1
- two-arms @ 10 cm, silhouette: IoU 0.53
- two-arms @ 10 cm, height: 154.4 mm tall for 100 mm
- two-arms @ 10 cm, stands: stands on 1 patch 0.00 mm deep; its centre of mass is outside the 1 patches it stands on
- two-arms @ 10 cm, plausible shapes: leg-1: drawn as a rectangle, built as a 3-cornered flat; leg-1: flat outline matches its drawn hull at IoU 0.67
- one-arm @ 10 cm, mirror twins equal: leg-1 and leg-2 differ by 18.9 mm mirrored across x
- one-arm @ 10 cm, long axes: arm-1: drawn 5.5:1 at 135°, built 1.0:1
- one-arm @ 10 cm, silhouette: IoU 0.58
- one-arm @ 10 cm, height: 191.2 mm tall for 100 mm
- one-arm @ 10 cm, stands: stands on 1 patch 0.00 mm deep; its centre of mass is outside the 1 patches it stands on
- one-arm @ 10 cm, plausible shapes: head-1: drawn as an oval, built as a 4-cornered box; leg-1: drawn as a rectangle, built as a 3-cornered flat; leg-1: flat outline matches its drawn hull at IoU 0.71; leg-2: drawn as a rectangle, built as a 3-cornered flat; leg-2: flat outline matches its drawn hull at IoU 0.70
- tiny-horns @ 10 cm, no forced losses: horn-1 forced off (Fold a pyramid: faces too small for this age; make the monster bigger, Fold a triangle prism: faces too small for this age; make the monster bigger, Flat cut-out: faces too small for this age; make the monster bigger); horn-2 forced off (Fold a pyramid: faces too small for this age; make the monster bigger, Fold a triangle prism: faces too small for this age; make the monster bigger, Flat cut-out: faces too small for this age; make the monster bigger); leg-1 forced off (Fold a box: faces too small for this age; make the monster bigger, Fold a hexagon prism: faces too small for this age; make the monster bigger, Flat cut-out: faces too small for this age; make the monster bigger); leg-2 forced off (Fold a box: faces too small for this age; make the monster bigger, Fold a hexagon prism: faces too small for this age; make the monster bigger, Flat cut-out: faces too small for this age; make the monster bigger)
- tiny-horns @ 10 cm, not buried: body-1 and head-1 overlap by 2.72 mm
- tiny-horns @ 10 cm, mirror twins equal: horn: 0 solids for 1 mirrored pairs; leg: 0 solids for 1 mirrored pairs
- tiny-horns @ 10 cm, silhouette: IoU 0.71
- tiny-horns @ 10 cm, height: 147.6 mm tall for 100 mm
- tiny-horns @ 10 cm, stands: stands on 1 patch 0.00 mm deep; its centre of mass is outside the 1 patches it stands on
- tiny-horns @ 10 cm, plausible shapes: head-1: drawn as an oval, built as a 4-cornered box
- eyes-in-head @ 10 cm, no forced losses: eye-1 forced off (Flat cut-out: faces too small for this age; make the monster bigger); eye-2 forced off (Flat cut-out: faces too small for this age; make the monster bigger); leg-1 forced off (Fold a box: faces too small for this age; make the monster bigger, Fold a hexagon prism: faces too small for this age; make the monster bigger, Flat cut-out: faces too small for this age; make the monster bigger); leg-2 forced off (Fold a box: faces too small for this age; make the monster bigger, Fold a hexagon prism: faces too small for this age; make the monster bigger, Flat cut-out: faces too small for this age; make the monster bigger)
- eyes-in-head @ 10 cm, mirror twins equal: eye: 0 solids for 1 mirrored pairs; leg: 0 solids for 1 mirrored pairs
- eyes-in-head @ 10 cm, silhouette: IoU 0.69
- eyes-in-head @ 10 cm, height: 160.5 mm tall for 100 mm
- eyes-in-head @ 10 cm, stands: stands on 1 patch 0.00 mm deep; its centre of mass is outside the 1 patches it stands on
- eyes-in-head @ 10 cm, plausible shapes: head-1: drawn as an oval, built as a 4-cornered box
- eyes-in-head @ 10 cm, pen art placed: eye carries 0 of 2 pen strokes
- mouth-art @ 10 cm, no forced losses: arm-1 forced off (Fold a box: faces too small for this age; make the monster bigger, Fold a hexagon prism: faces too small for this age; make the monster bigger, Flat cut-out: faces too small for this age; make the monster bigger); arm-2 forced off (Fold a box: faces too small for this age; make the monster bigger, Fold a hexagon prism: faces too small for this age; make the monster bigger, Flat cut-out: faces too small for this age; make the monster bigger); leg-1 forced off (Fold a box: faces too small for this age; make the monster bigger, Fold a hexagon prism: faces too small for this age; make the monster bigger, Flat cut-out: faces too small for this age; make the monster bigger); leg-2 forced off (Fold a box: faces too small for this age; make the monster bigger, Fold a hexagon prism: faces too small for this age; make the monster bigger, Flat cut-out: faces too small for this age; make the monster bigger)
- mouth-art @ 10 cm, not buried: body-1 and head-1 overlap by 2.54 mm
- mouth-art @ 10 cm, mirror twins equal: arm: 0 solids for 1 mirrored pairs; leg: 0 solids for 1 mirrored pairs
- mouth-art @ 10 cm, silhouette: IoU 0.63
- mouth-art @ 10 cm, height: 151.0 mm tall for 100 mm
- mouth-art @ 10 cm, stands: stands on 1 patch 0.00 mm deep; its centre of mass is outside the 1 patches it stands on
- mouth-art @ 10 cm, plausible shapes: head-1: drawn as an oval, built as a 4-cornered box
- mouth-art @ 10 cm, pen art placed: head carries 6 of 7 pen strokes; body carries 1 of 0 pen strokes
- head-overlap @ 10 cm, no forced losses: leg-2 forced off (Fold a box: faces too small for this age; make the monster bigger, Fold a hexagon prism: faces too small for this age; make the monster bigger, Flat cut-out: faces too small for this age; make the monster bigger)
- head-overlap @ 10 cm, not buried: body-1 and head-1 overlap by 17.7 mm
- head-overlap @ 10 cm, mirror twins equal: leg: 1 solids for 1 mirrored pairs
- head-overlap @ 10 cm, height: 157.9 mm tall for 100 mm
- head-overlap @ 10 cm, stands: stands on 1 patch 0.00 mm deep; its centre of mass is outside the 1 patches it stands on
- head-overlap @ 10 cm, plausible shapes: head-1: drawn as an oval, built as a 4-cornered box; leg-1: drawn as a rectangle, built as a 3-cornered flat; leg-1: flat outline matches its drawn hull at IoU 0.70
- tail-behind @ 10 cm, no forced losses: leg-1 forced off (Fold a box: faces too small for this age; make the monster bigger, Fold a hexagon prism: faces too small for this age; make the monster bigger, Flat cut-out: faces too small for this age; make the monster bigger); leg-2 forced off (Fold a box: faces too small for this age; make the monster bigger, Fold a hexagon prism: faces too small for this age; make the monster bigger, Flat cut-out: faces too small for this age; make the monster bigger)
- tail-behind @ 10 cm, not buried: body-1 and tail-1 overlap by 20.1 mm
- tail-behind @ 10 cm, mirror twins equal: leg: 0 solids for 1 mirrored pairs
- tail-behind @ 10 cm, long axes: tail-1: drawn 3.5:1 at 159°, built at 0°
- tail-behind @ 10 cm, silhouette: IoU 0.52
- tail-behind @ 10 cm, height: 135.5 mm tall for 100 mm
- tail-behind @ 10 cm, stands: stands on 1 patch 0.00 mm deep; its centre of mass is outside the 1 patches it stands on
- tail-behind @ 10 cm, front/back depth: tail-1 is not behind the body (z 0.0, body 0.0)
- tail-behind @ 10 cm, plausible shapes: head-1: drawn as an oval, built as a 4-cornered box
- floating-parts @ 10 cm, no forced losses: horn-1 forced off (Fold a pyramid: faces too small for this age; make the monster bigger, Fold a triangle prism: faces too small for this age; make the monster bigger, Flat cut-out: faces too small for this age; make the monster bigger)
- floating-parts @ 10 cm, joined to parent: arm-1 is 16.9 mm from body-1
- floating-parts @ 10 cm, mirror twins equal: leg-1 and leg-2 differ by 1.05 mm mirrored across x
- floating-parts @ 10 cm, silhouette: IoU 0.48
- floating-parts @ 10 cm, height: 185.3 mm tall for 100 mm
- floating-parts @ 10 cm, plausible shapes: head-1: drawn as an oval, built as a 4-cornered box; arm-1: drawn as a rectangle, built as a 3-cornered flat; arm-1: flat outline matches its drawn hull at IoU 0.70
- bat-wings @ 10 cm, no forced losses: leg-1 forced off (Fold a box: faces too small for this age; make the monster bigger, Fold a hexagon prism: faces too small for this age; make the monster bigger, Flat cut-out: faces too small for this age; make the monster bigger); leg-2 forced off (Fold a box: faces too small for this age; make the monster bigger, Fold a hexagon prism: faces too small for this age; make the monster bigger, Flat cut-out: faces too small for this age; make the monster bigger)
- bat-wings @ 10 cm, mirror twins equal: wing-1 and wing-2 differ by 21.5 mm mirrored across x; leg: 0 solids for 1 mirrored pairs
- bat-wings @ 10 cm, silhouette: IoU 0.57
- bat-wings @ 10 cm, height: 138.9 mm tall for 100 mm
- bat-wings @ 10 cm, stands: stands on 1 patch 0.00 mm deep; its centre of mass is outside the 1 patches it stands on
- bat-wings @ 10 cm, front/back depth: wing-1 is not behind the body (z 0.0, body 0.0); wing-2 is not behind the body (z 0.0, body 0.0)
- bat-wings @ 10 cm, plausible shapes: head-1: drawn as an oval, built as a 4-cornered box
- side-lizard @ 10 cm, not buried: body-1 and leg-1 overlap by 8.57 mm
- side-lizard @ 10 cm, mirror twins equal: leg: 2 solids for 2 mirrored pairs
- side-lizard @ 10 cm, height: 152.4 mm tall for 100 mm
- side-lizard @ 10 cm, front/back depth: leg: 2 solids for 2 mirrored pairs
- side-lizard @ 10 cm, plausible shapes: leg-2: drawn as a rectangle, built as a 3-cornered flat; leg-2: flat outline matches its drawn hull at IoU 0.75
- side-dog @ 10 cm, mirror twins equal: leg: 2 solids for 2 mirrored pairs
- side-dog @ 10 cm, height: 246.9 mm tall for 100 mm
- side-dog @ 10 cm, stands: stands on 1 patch 0.00 mm deep; its centre of mass is outside the 1 patches it stands on
- side-dog @ 10 cm, front/back depth: leg: 2 solids for 2 mirrored pairs
- side-dog @ 10 cm, plausible shapes: leg-1: flat outline matches its drawn hull at IoU 0.67; leg-2: flat outline matches its drawn hull at IoU 0.65; tail-1: flat outline matches its drawn hull at IoU 0.73
- tiny-corner @ 10 cm, no forced losses: eye-1 forced off (Flat cut-out: faces too small for this age; make the monster bigger); arm-1 forced off (Fold a box: faces too small for this age; make the monster bigger, Fold a hexagon prism: faces too small for this age; make the monster bigger, Flat cut-out: faces too small for this age; make the monster bigger); arm-2 forced off (Fold a box: faces too small for this age; make the monster bigger, Fold a hexagon prism: faces too small for this age; make the monster bigger, Flat cut-out: faces too small for this age; make the monster bigger)
- tiny-corner @ 10 cm, mirror twins equal: arm: 0 solids for 1 mirrored pairs; leg: 1 solids for 1 mirrored pairs; eye: 0 solids for 1 mirrored pairs
- tiny-corner @ 10 cm, long axes: leg-1: drawn 2.1:1 at 93°, built 1.4:1
- tiny-corner @ 10 cm, silhouette: IoU 0.76
- tiny-corner @ 10 cm, height: 168.2 mm tall for 100 mm
- tiny-corner @ 10 cm, stands: stands on 1 patch 0.00 mm deep; its centre of mass is outside the 1 patches it stands on
- tiny-corner @ 10 cm, plausible shapes: head-1: flat outline matches its drawn hull at IoU 0.85; leg-1: flat outline matches its drawn hull at IoU 0.45
- huge @ 10 cm, no forced losses: horn-1 forced off (Fold a pyramid: faces too small for this age; make the monster bigger, Fold a triangle prism: faces too small for this age; make the monster bigger, Flat cut-out: faces too small for this age; make the monster bigger); horn-2 forced off (Fold a pyramid: faces too small for this age; make the monster bigger, Fold a triangle prism: faces too small for this age; make the monster bigger, Flat cut-out: faces too small for this age; make the monster bigger); arm-1 forced off (Fold a box: faces too small for this age; make the monster bigger, Fold a hexagon prism: faces too small for this age; make the monster bigger, Flat cut-out: faces too small for this age; make the monster bigger); arm-2 forced off (Fold a box: faces too small for this age; make the monster bigger, Fold a hexagon prism: faces too small for this age; make the monster bigger, Flat cut-out: faces too small for this age; make the monster bigger)
- huge @ 10 cm, mirror twins equal: horn: 0 solids for 1 mirrored pairs; arm: 0 solids for 1 mirrored pairs; leg-1 and leg-2 differ by 1.64 mm mirrored across x
- huge @ 10 cm, height: 166.6 mm tall for 100 mm
- huge @ 10 cm, stands: its centre of mass is outside the 1 patches it stands on
- huge @ 10 cm, plausible shapes: head-1: drawn as an oval, built as a 4-cornered box
- scribble-body @ 10 cm, no forced losses: arm-1 forced off (Fold a box: faces too small for this age; make the monster bigger, Fold a hexagon prism: faces too small for this age; make the monster bigger, Flat cut-out: faces too small for this age; make the monster bigger); arm-2 forced off (Fold a box: faces too small for this age; make the monster bigger, Fold a hexagon prism: faces too small for this age; make the monster bigger, Flat cut-out: faces too small for this age; make the monster bigger); leg-1 forced off (Fold a box: faces too small for this age; make the monster bigger, Fold a hexagon prism: faces too small for this age; make the monster bigger, Flat cut-out: faces too small for this age; make the monster bigger); leg-2 forced off (Fold a box: faces too small for this age; make the monster bigger, Fold a hexagon prism: faces too small for this age; make the monster bigger, Flat cut-out: faces too small for this age; make the monster bigger)
- scribble-body @ 10 cm, not buried: body-1 and head-1 overlap by 2.61 mm
- scribble-body @ 10 cm, mirror twins equal: arm: 0 solids for 1 mirrored pairs; leg: 0 solids for 1 mirrored pairs
- scribble-body @ 10 cm, silhouette: IoU 0.67
- scribble-body @ 10 cm, height: 135.4 mm tall for 100 mm
- scribble-body @ 10 cm, stands: stands on 1 patch 0.00 mm deep; its centre of mass is outside the 1 patches it stands on
- scribble-body @ 10 cm, plausible shapes: head-1: drawn as an oval, built as a 4-cornered box

</details>

### Choices and limits

- **Rectangles.** Requirement 9.8 names elongated rectangles. The check applies to every drawn rectangle, because no rectangle should become a triangle. Elongation still gates the long-axis check.
- **Folded outlines.** A folded part's outline is not compared with its drawn part, only the whole silhouette is, along with the corner rules. A drawn rectangle built as a front-facing hexagon prism would pass every per-part check.
- **Twins drawn unlike each other.** In case 14 the drawn arms overlap at IoU 0.56 and the legs at 0.62 once one is mirrored. In case 05 the horns overlap at 0.58. A pair needs at least 0.70 for two equal flat cards to each match their own drawn hull at 0.85, so these parts can pass both checks only as folded solids.
- **Ground tolerance.** A foot within 2 mm of the lowest point touches the table, the same tolerance as joining a parent. A shorter leg settles onto the table when the model is set down. Attachments keeps legs within 1 mm of the body and twins keeps them equal within 1 mm, so legs glued flush stay inside this tolerance.
- **Parents.** Joined to parent uses the plan's own tree. In 6 runs of cases 01, 10 and 15, the plan names the body as a horn's or the arm's parent while the model glues the part to the head, so the check fails. Attachments checks the parent the case expects.
- **The view question** is recorded, not scored.
- **The checks still overlap.** A missing solid fails counts, order, attachments and twins at once.
