# Reconstruction eval baseline

This file records what the drawing-to-paper pipeline builds from 16 hard drawings, before any fix. The pipeline is the stroke adapter, the plan, and `previewSolids`. The run is on `skeleton-papercraft` at dda9caa, whose pipeline code is the same as at 2e728de.

- To rerun, use `npm run eval:reconstruct`. It writes `out/`, prints the table below, and exits 1 while any check fails.
- To refresh the screenshots in `baseline/`, run `npx --yes tsx evals/reconstruct/run.ts --baseline`.
- Each drawing goes through the app's own reducer, `solve`, and `pickLesson`, the same calls the app makes. Unsure parts are confirmed as read. The settings are the app's defaults for a new drawing: ages 7 to 8, 4 sheets, a 40-minute lesson, and 10 cm. Each drawing also runs at 15 cm and 20 cm.
- Each case's `expect` in `cases/*.ts` says what a modeller would build. `criteria.ts` holds the five checks:
  - **Solids per category.** Each category has the number of solids in `expect.solids`.
  - **No silent drop.** Every drawn part is built, or left off for a reason the plan shows. Accepted reasons are faces too small, too big for a sheet, over the lesson time, and above the age band.
  - **Connected to body.** Every solid reaches a body solid through solids that touch within 1 mm. The distances come from the solids' faces.
  - **Left/right order.** The solids of the listed categories run left to right in the listed order.
  - **Attachments.** A part touches its host within 1 mm, on the expected side.

## Score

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

## What the checks do not see yet

- Part shape is not checked. Case 04 passes while its arm is a cube and its legs are triangles.
- Two things are recorded in `expect` but not scored yet: where pen art lands (`art`), and near/far leg pairs in side views (`acrossDepth`). Case 07's tongue on the body and the side views' missing far legs show only in the pictures. Case 12's missing far legs are also caught by the leg count.
- The checks are not independent. A missing solid also fails left/right order and attachments.
