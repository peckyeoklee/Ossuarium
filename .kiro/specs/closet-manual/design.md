# Design: closet-manual

## Shape of the app
```
src/
  App.tsx            screens + stepper; runs a sample reading or an upload
  flow.ts            pure reducer: pick → (reading) → confirm → choose → manual
  manual.ts          solve(): createSession over the costume pack, plus the wearer's wants; present(); canGet(); summarise()
  reading.ts         sample and upload readings (readerClient.ts transport), tidy(), removePart()
  lines.ts           the Necromancer's lines (pure, tested for time and engine words)
  Voice.tsx          the line at the top of a screen, with a line-art skull mark
  PhotoParts.tsx     the photo with thin part outlines (dashed for unsure)
  screens/           Pick (+ Preview), Reading, Confirm, Choose, ManualScreen, ChangePanel
```
The old chat (`src/chat/`, `Witch.tsx`, `listings.ts`, `theme.ts`, `solve.ts`) is no longer imported by the app. It still compiles and its tests pass; deleting it is left to the owner (the agent's delete command was blocked).

## Decisions
- **A wizard with a voice, not a chat log.** The chat put the manual at the end of a long scroll. Each screen now has one Necromancer line and one job. The voice stays in the lines ("I count 8 parts. 2 of them I can't vouch for. Your call.").
- **Change a part = a judge wrapper.** `wantJudge` keeps only options of the wanted kind (purchase or recipe) when one is usable; Own it goes through `settings.own`. The engine still decides cost and skill, so the decision rule is unchanged.
- **Disabled ways say why.** `canGet` asks the pack's `options()` with the same seeded prices: a recipe needs every material priced, any way needs the wearer's skill.
- **Brims.** A hat is one part in a picture, but two in the build. `withBrims` inserts a `brim` part between the hat and its parent (the brim takes the hat's confidence), so the model stacks a disc on the head and the crown on the disc. `realise` only changes the crown's primitive (cone → cylinder for top and wide hats), never the placed box, so the contact and height laws hold. A bought hat gets a second purchase option `…+brim` with `covers: [brimId]`, so the hat and brim are one purchase. The `brim` category is hidden from the reader's prompt.
- **Category order** is dressing order (top, bottom, footwear, outer, accessory, hair, brim, headwear, makeup, prop), because Instruct orders sibling steps by it.
- **Prices** come only from the pack's seeded catalogue (`kind: "seeded"`), shown through `PriceInfo`. The seeded source is named "Demo catalogue (illustrative)" so the popover is honest and short. The live shop listing path from the old chat is not wired into this flow.
- **Print**: the app wraps everything but the manual in `sk-no-print`; ManualView's print CSS does the rest.
- **Upload**: `getStatus()` first; if the local proxy is down or has no key, the app returns to Picture with a friendly line and a one-line developer hint. No `/api/read` is built here.

## Known limits
- The cover's finished-costume drawing is the engine's low-poly model: a box torso on a cylinder skirt. It reads as a figure, not a person.
- "Copied by hand on <date>" is ui's wording for seeded prices; these seeded prices are illustrative placeholders (see `docs/HONESTY.md`). The source name says "illustrative".
- Budget is shown as over or under in the Necromancer's line; the engine's overage ranking is not shown.
