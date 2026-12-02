---
inclusion: always
---
# Product

Working name: **Dissect**. Rename before submission: "Ossuary", "Marrow" and "Autopsy" are already used by Kiroween 2026 repos, and this repo is named `ossuary-`.

## What the skeleton is
Dissect is a Skeleton Crew entry for Kiroween 2026. It is a skeleton for **picture → 3D model → buildable plan** apps:

Picture → **Read** (one or more readers: an AI vision model, a stroke reader, a fixture) → **Fuse** (merge the readings by confidence) → **Confirm** (the user fixes parts, view, what attaches to what) → **Reconstruct** (a 3D proxy model: one low-poly solid per part on a part tree) → **Judge** (2–4 ways to make each part) → **Solve** (exact best combination within budget, hands-on minutes and skill) → **Assemble** (ordered steps, joints, the built 3D model) → **Shop** (each part points at its raw materials with live, seeded or search links, plus one combined list) → **Verdict** (the pack's one-line answer).

The engine owns every stage's data shape and rules. A pack supplies only domain knowledge: part categories, shape and depth priors, tiers, the skill scale, the objective, how to judge a part, the verdict, the theme, and test cases.

## What it is good at (fit criteria)
A domain fits when all of these hold:
1. **One picture shows the parts.** The thing is made of visible, separable parts (a costume's wig, cape and boots; a monster's head, horns and legs).
2. **The parts form a tree.** Each part attaches to one other part on a known side (horns on top of the head, cape behind the shoulders).
3. **Low-poly is the right look.** A proxy of boxes, cylinders, cones, prisms, extruded outlines and flat cards is a faithful enough 3D reading for planning.
4. **Each part has 2–4 ways to get it** (buy, own, modify, build; fold, flat, skip).
5. **Costs and hands-on minutes add up across parts**, and one objective (money, or how far the result drifts from the picture) is worth minimising.

Good fits: cosplay and costumes, papercraft and craft models, cardboard or foam props, model kits, party and yard decorations.
Poor fits: dish photos (most ingredients are hidden, parts do not form a tree, and cooking time overlaps), photo-real 3D scanning, anything priced by live inventory.

## Apps (the two that prove the skeleton)
- **Monster Papercraft** (`apps/papercraft`): a child draws a monster on an in-app canvas; a teacher or parent gets a 3D paper preview, printable A4 nets with fold lines and glue tabs, and the verdict "Glues together · needs 3 sheets of A4". Drawings only, never photos of children.
- **Closet Necromancer** (`apps/closet-necromancer`): a costume reference image → a 3D proxy on a mannequin → a buy/own/modify/build plan against an event deadline.
- **Witch's Kitchen** is demoted to a recipe provider: costume `build` options may be kitchen sub-plans (fake blood, flour paste, tea-dye bath). It is not a picture-reading app.

## Audience
Papercraft: a teacher or parent planning a lesson, and a child aged 5 and up doing the building. Costume: someone making their first costume, with one event, a fixed budget and a deadline. The product is global: never assume a country, currency or store.

## Non-goals for the hackathon
Accounts, payments, a mobile app, photo-real meshes, a live Amazon or Google Shopping integration, affiliate revenue claims.
