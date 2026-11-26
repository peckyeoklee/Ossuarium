# Design: closet-necromancer

## Pack (`packs/costume/`)
| Category | Tiers | Example options (skill) |
| --- | --- | --- |
| hair | buy, own, modify | buy a wig (1), restyle a wig (3) |
| headwear | buy, own, modify, build | buy a hat (1), craft-foam hat (3) |
| top | buy, own, modify | thrifted blouse (1), dye and distress (2) |
| outer | buy, own, modify, build | buy a cape (1), tea-dye a sheet (2, sub-plan), sew a cape (4) |
| bottom | buy, own, modify | own skirt (1), hem and tatter (2) |
| footwear | buy, own, modify | own boots (1), boot covers (3) |
| accessory | buy, own, build | buy a lantern (1), jar lantern (2) |
| prop | buy, build | papier-mâché (3, sub-plan) |
| makeup | buy, build | buy fake blood (1), make it (1, sub-plan) |

## Difficulty scale
1 no tools · 2 scissors, glue, dye · 3 hot glue and foam, basic hand-sewing · 4 machine sewing, patterns · 5 moulding, casting, wiring.

## Theme
`layout: "bodyMap"`, dark parchment tokens, copy in plain words ("Ready in 6 evenings for 38.40").

## Deadline handling
Days left come from the event date. Each `buy` option carries `deliveryDays` from the source; options arriving late are excluded in the app layer before `solve`. No change to `core/`.

## Fixture
`fixtures/lantern-witch/`: an original illustration or a photo of a real build (photo must be ours, no third-party IP). Parts and seeded prices are captured with source, URL and date per `steering/evidence.md`.
