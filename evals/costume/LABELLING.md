# How the costume answer keys are written

The answer keys in `cases.ts` and the reader's instructions in `packs/costume/reading.ts` follow the same rules, so the
reader is scored against conventions it was actually told. Change both together.

- **Root**: the main torso garment (shirt, blouse, top, dress, robe; a dress or robe counts as `top`), side `front`.
- **Second torso layer** (corset, waistcoat, bodice): `top`, parent the root, side `front`.
- **Outer** (coat, jacket, bolero, cape, cloak, shawl): parent the root, side `back` (`front` also accepted for jackets).
- **Bottom** (skirt, trousers, leggings, petticoat): parent the root, side `bottom`; a petticoat may hang from the skirt.
- **Footwear**: parent the bottom garment (the root if none), side `bottom`.
- **Hair**: only a wig or clearly styled costume hair; natural hair is optional.
- **Headwear**: on the hair part if there is one, else the root, side `top`.
- **Makeup**: on the root, side `top`.
- **Accessories**: on what they sit on (goggles on a hat: `front`; glasses, patches, necklaces: root `top`; belts and pouches: root `front`).
- **Props**: held things on the root, side `left`/`right` as seen in the image; things the person sits in or rides: side `bottom`.
- **Pairs** are one item with copies 1. **Trims** sewn onto a garment belong to it.

Keys mark a part `optional` when listing it or leaving it out are both fair (natural hair, everyday shoes, small jewellery),
and list `parentAlt`, `sideAlt`, `categoryAlt` for honest ambiguities. Every change to a key after a run is recorded at
the top of `cases.ts`, because changing a key after seeing a model's answer can flatter the model.
