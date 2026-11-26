# Requirements: closet-necromancer (app 1, costumes)

> Status (revision 4): this is the second app that proves the skeleton. Input is a costume reference image (a character picture, never a photo of a child). It must also use the engine's AI reader, shape priors for a mannequin (wig on head, cape behind the torso, boots as mirrored copies), and ship 8+ reconstruction cases (reconstruct-core Requirement 5). Its body map is a view of the engine's 3D proxy model, not a separate drawing.

## Introduction
Snap or upload a costume reference. The app breaks it into parts, then shows the cheapest way to have it ready by the event, mixing what you buy, already own, modify, or make. Pack id `costume`. Demo characters must be original or public domain (for example an original "lantern witch", Dracula, Frankenstein's creature). No trademarked characters or logos.

## Requirement 1: Costume taxonomy
1. The pack SHALL define these categories: `hair` (wig or hair styling), `headwear`, `top`, `outer` (cape, coat), `bottom`, `footwear`, `accessory`, `prop`, `makeup`.
2. `makeup` and `prop` SHALL allow the `build` tier; `footwear` SHALL NOT allow `build`.

## Requirement 2: Event deadline
**User story:** As a first-timer with an event date, I want the plan to fit the days I have, so that I'm not left half-finished.
1. WHEN the user enters an event date and hours available per day THEN the app SHALL set `Constraints.minutes` to days × hours × 60.
2. WHEN a `buy` option has a delivery time longer than the days left THEN the option SHALL be excluded with the reason "arrives after the event".

## Requirement 3: Body map view
1. The plan SHALL be shown on a body outline, with each part pinned to its region and coloured by tier.
2. WHEN the user taps a pinned part THEN the app SHALL show its options and the explain lines.

## Requirement 4: Wardrobe as inventory
1. WHEN the user ticks "I own something like this" on a part THEN the app SHALL add an `own` option at cost 0 and, if the item needs changes, a `modify` option.

## Requirement 5: Kitchen sub-plans
**User story:** As a cosplayer, I want fake blood or a tea-dyed cloak priced from a real recipe, so that "make it" has an honest cost.
1. The pack SHALL declare sub-plans for at least: `makeup.fake-blood` → kitchen `fake-blood`, `prop.papier-mache` → kitchen `flour-paste`, `outer.tea-dye` → kitchen `tea-dye-bath`.
2. WHEN a sub-plan option is shown THEN its card SHALL say "made in the kitchen" and open the kitchen recipe on tap.

## Requirement 6: Demo fixture
1. The pack SHALL ship a fixture "lantern witch" (original character) with at least 7 parts, labelled "seeded".
2. Across the budget slider's range on this fixture, at least 3 parts SHALL change tier.

## Requirement 7: Materials and shopping (revision 5)
1. Each costume part's pointer on the mannequin model SHALL list its materials for the chosen way of making (for example EVA foam 5 mm and contact cement for a foam horn; a ready-made item for `buy`), with live, seeded and search links.
2. Costume cost SHALL come from material prices per engine-core Requirement 13.5.
