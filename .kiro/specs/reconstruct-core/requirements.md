# Requirements: reconstruct-core (picture → 3D proxy model)

## Introduction
The skeleton's promise is **picture → 3D model → buildable plan**. This spec covers the first half, which every app shares: reading a picture (with an AI reader, a pack reader, or both), fusing the readings, letting the user confirm them, and reconstructing a low-poly 3D proxy model. engine-core Requirements 10–12 state the contract; this spec states how it is proven.

Why it exists: an eval of 16 children's drawings scored 0 of 16 on the first version (`evals/reconstruct/BASELINE.md`). Three independent modeller reviews traced every failure to the same causes: no view, no part tree, no sides or copies, sizing that deleted small parts, and 3D placement written inside one pack. Those fixes belong to the skeleton, so every pack gets them.

## Glossary
- **Reader**: anything that turns a picture into a `Dissection` (AI model, stroke reader, fixture, replay).
- **Form**: the primitive a part reads as: `box`, `cylinder`, `cone`, `prism`, `extrusion` (a drawn outline with depth) or `card` (a flat outline).
- **Shape prior**: a pack's default form, depth and axis rule per category.
- **Target model**: the 3D reading of the picture. **Built model**: the target model after each part's chosen option is applied.
- **Case**: a picture (or a recorded reading of it) plus what a correct reading must contain.

## Requirement 1: Readings carry form and outline
1. Each part's placement SHALL carry a `form` claim and, when a reader can see it, an `outline` (polygon, 0..1 of the region).
2. A pack's shape prior SHALL supply the form, depth ratio and axis rule when no reader claims them (`assumed`).

## Requirement 2: AI reader
1. The AI reader SHALL build its request from the pack's reading instructions plus a schema the engine derives from the pack's categories, views, sides and forms, so a model cannot answer outside the pack's vocabulary.
2. The AI reader SHALL accept only an image the app rendered or the user chose as a reference; the engine has no camera or file access.
3. A response that fails to parse SHALL count as a failed reader (engine-core 1.3), never as an empty picture.

## Requirement 3: Fusion
1. Fusion SHALL be deterministic: the same readings in any order give the same fused `Dissection`.
2. A part found by only one reader SHALL be kept with that reader's claims.
3. A category claim that comes from an explicit user act (a labelled crayon, a confirm tap) SHALL be `stated` and SHALL NOT be overridden by any reader.

## Requirement 4: Reconstruction laws (checked on every pack)
For every case and fixture of every pack, at the pack's default settings:
1. Every drawn part copy has exactly one solid, and no part is lost unless its reading says so.
2. Every non-root solid touches its parent within 2 mm, and no solid's centre is inside another solid.
3. Overall height is within 1% of the target.
4. Mirror copies are symmetric within 1 mm.
5. Elongated parts (region aspect ≥ 2) follow the drawn long axis within 15°.
6. The target model's projection along the view, compared with the drawn parts, has IoU ≥ 0.8.
7. Reconstruction is unchanged when the picture is translated or uniformly scaled.

## Requirement 5: Reader accuracy (measured, not assumed)
1. Each pack SHALL ship at least 8 cases with expected view, categories, parents, sides and copies.
2. The reader eval SHALL report accuracy per field (view, category, parent, side, copies) for each reader alone and for the fused reading, on recorded readings.
3. The fused reading SHALL be at least as accurate as the best single reader on every field.

## Requirement 6: Proof bar for "satisfactory"
1. Requirement 4 laws pass on every case of every pack.
2. Fused reader accuracy is at least 90% on every field across all cases.
3. An independent reviewer, who did not write the code, looks at the contact sheet of every case (picture, target model from three angles, built model) and marks each one satisfactory, with a reason for any that is not.
