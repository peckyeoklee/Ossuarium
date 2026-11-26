# Requirements: witchs-kitchen (app 2, food)

> Status (revision 4): demoted. Dish photos are a poor fit for picture → 3D (hidden ingredients, no part tree, overlapping time), so the kitchen is no longer a picture-reading app. It survives only as a provider of recipe sub-plans (fake blood, flour paste, tea-dye bath) for costume `build` options. Requirements 1, 4 and 8 below are out of scope unless this changes.

## Introduction
Snap or upload a dish. The app breaks it into components, then shows the cheapest way to make it in the time you have, mixing what you buy ready-made, already have in the pantry, adjust, or cook from scratch. Pack id `kitchen`. It also serves recipes as sub-plans to other packs.

## Requirement 1: Components
1. The pack SHALL define categories: `base` (bread, rice, pasta), `protein`, `veg`, `sauce`, `pickle`, `topping`, `drink`, `craft` (non-food recipes such as tea-dye bath or flour paste).
2. WHEN an ingredient cannot be seen in the photo (for example oil or salt) THEN it SHALL be labelled "assumed" and SHALL be removable.

## Requirement 2: Pantry
1. WHEN the user marks a pantry item THEN the matching component SHALL get an `own` option at cost 0.

## Requirement 3: Servings
1. WHEN the user changes servings THEN cost and minutes SHALL scale per the recipe's scaling rule (linear cost; minutes = fixed prep + per-serving time).

## Requirement 4: Cook timeline view
1. The plan SHALL be shown as a timeline ordered so that steps that can run in the background (proving, pickling, simmering) start first.
2. Each step SHALL show its skill level and minutes.

## Requirement 5: Buy-vs-make examples
1. The pack SHALL include buy-vs-make options for at least pickled onion, mayonnaise and bread, each with a dated price for the buy option.

## Requirement 6: Recipes as sub-plans
1. The pack SHALL expose plan ids `fake-blood`, `flour-paste` and `tea-dye-bath`, each a small plan with priced ingredients.
2. WHEN another pack requests one of these plans THEN the pack SHALL return it without sub-plan references of its own.

## Requirement 7: Safety copy
1. Non-food `craft` recipes SHALL carry the label "not for eating".
