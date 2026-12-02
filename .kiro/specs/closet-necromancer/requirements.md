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

## Requirement 8: The Necromancer's conversation (revision 6)
**User story:** As a first-timer, I want to be talked through my costume one question at a time, so that I get a plan without filling in a form.
1. The app SHALL be one guided conversation with a narrator, "the Necromancer", in place of the Snap → Check → Plan → Shop screens.
2. WHEN the user sends a picture THEN the app SHALL start reading it in the background and SHALL ask the event date, the budget and the hours per evening while it reads.
3. WHEN the reading and all three answers are in THEN the app SHALL show the dissection in the conversation: the picture with every part boxed and labelled.
4. The app SHALL ask only about parts below the confirm threshold ("Is the pendant necklace part of your costume?"); confident parts SHALL be accepted without a question.
5. The app SHALL ask which parts the user owns by letting them tap parts on the picture, and SHALL ask "as-is or needs changes" only for owned parts whose category allows `modify`.
6. The plan SHALL appear as a card with the verdict, the parts grouped by tier, and the chips Cheaper, Faster, Change a part and Shopping list. Each change SHALL add a new plan card; earlier cards SHALL shrink to their verdict.
7. Every question SHALL have tap answers. Typed messages SHALL map onto the same actions (date, budget, hours, own, remove, prefer a tier, cheaper, faster); anything else SHALL get a reply saying what the Necromancer can change.
8. WHEN the user asks for a tier for a part ("I'd rather make the hat") THEN the pack SHALL keep only options of that tier, excluding the rest with the reason "you asked to <tier>"; IF no option of that tier is possible THEN the wish SHALL be ignored and the card SHALL say so.
9. The conversation SHALL end with a shopping list that can be ticked off, printed or downloaded.

## Requirement 9: Find it online (revision 7)
1. The Necromancer SHALL ask which country shops must ship to, offering the browser's country first, and SHALL NOT assume one.
2. WHEN the parts are settled THEN the app SHALL search the shops for every part in the background (crop of the part + its label, via the sourcing `find_matches` tool) while the user marks owned parts, and SHALL wait for the searches before the first plan.
3. A `buy` option SHALL be priced from the part's first live listing when it is in the catalogue currency; otherwise it SHALL keep its placeholder price and the card SHALL say why.
4. Each part the plan buys SHALL show its matches (photo, price, store, how alike, link). Tapping another match SHALL make it the chosen one and keep `buy` for that part.
5. The shopping list SHALL link live items to their shop and mark them "live"; delivery time for live items SHALL be labelled an estimate.
