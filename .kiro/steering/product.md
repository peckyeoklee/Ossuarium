---
inclusion: always
---
# Product

Name: **Skeleton Key** (engine and library). Pitch: **Turn a picture of something complex into a flat-pack instruction manual.** Apps: Closet Necromancer (costumes) and Paper Haunt (paper decorations). `north-star.md` overrides this file where they differ.

## What the skeleton is
Skeleton Key is a generic engine. A picture goes in and a priced, buildable plan comes out. Domain knowledge lives in packs; the engine owns every stage's data shape and rules.

Pipeline (use exactly these names): **Read → Confirm → Model → Enumerate → Decide → Assemble → Instruct → Verdict**. Instruct (the flat-pack manual) is specified in `north-star.md`.

1. **Read**: an injected reader turns a picture into parts, each with a confidence from 0 to 1. Any vision model works; core holds no SDK or key. A fixture or replay reader makes tests and demos deterministic, labelled "replayed".
2. **Confirm**: a part with confidence strictly below 0.6 is `needsConfirm` and stays out of totals until confirmed (exactly 0.6 passes). The user can add, remove and rename parts.
3. **Model**: a deterministic low-poly model built from the part tree and the pack's shape priors. If modelling fails, the plan still prices and shows "model unavailable".
4. **Enumerate**: the pack's `options(part, ctx)` returns options. Prices arrive as `ctx.price`; a pack never fetches.
5. **Decide**: per part, the best objective option within the user's skill and optional `maxMakes`.
6. **Assemble**: shopping list (each real pack purchase counted once), totals, links, `sharedSavings`.
7. **Verdict**: the pack's one-line answer.

A pack supplies only domain knowledge: categories, shape priors, the skill scale, options, the objective, the verdict and samples. The full contract is in `.kiro/specs/skeleton/requirements.md` (R8).

## Fit criteria
A domain fits when all of these hold:
1. One picture shows separable parts.
2. The parts form a tree: each attaches to one parent, with one root.
3. A low-poly model (boxes by default) is a faithful enough reading for planning.
4. Each part has one or more ways to get it (buy, make, or already own).
5. Costs add up across parts, and one objective (default: integer cents, lower is better) is worth minimising.

Poor fits: photo-real 3D scanning, things whose parts are mostly hidden, anything priced by live inventory.

## Non-goals
Accounts, payments, a mobile app, photo-real meshes, a live Amazon or Google Shopping integration, affiliate revenue claims, any time dimension. `maxMakes` is a count cap on make-yourself picks, see the skeleton requirements.

Apps are built later on top; see their specs.
