# Demo video: script and shot list (target 2:50)

Rules from Devpost: under 3 minutes (judges may stop at 3:00); no third-party trademarks, copyrighted music or other copyrighted material. Check every line against `docs/HONESTY.md` before recording.

About 380 spoken words, roughly 2:45 at a calm pace. Timings are targets. **[CONFIRM]** marks a click path to check against the ported apps before filming.

---

## 0:00–0:15 Hook

**On screen:** a costume photo goes into Closet Necromancer; three seconds later a priced plan appears. Title card: *Ossuarium: picture in, plan out.*

> You have a photo of a costume you love. What do you buy, what do you make, and what do you already own? Ossuarium answers that from one picture: a priced, buildable plan.

## 0:15–0:40 The skeleton

**On screen:** the playground with its seven panels, then `npm run demo` scrolling through the steps in the terminal. Highlight each step name as it's spoken.

> Underneath is Skeleton Key, a generic engine. Every app runs the same seven steps: read, confirm, model, enumerate, decide, assemble, verdict. The engine knows nothing about costumes or paper. All the domain knowledge lives in a pack: its parts, the skill scale, the ways to get each part, and the one-line verdict.

## 0:40–1:20 App 1: Closet Necromancer (costume)

**On screen** (`npm run dev:costume`, checked on the ported app):
1. Tap the first photo (witch on the stairs). Boxes are drawn on the parts, labelled "replayed".
2. Pick "3 · Hot glue, foam, hand-sewing", then "$100".
3. The bead bracelet comes up 40% sure: answer "No, not part of it".
4. Tap the sandals (you own them), then "Done →". Plan: "Costume for $62.00; buy 1, change 3, use 1 of yours". Each price shows kind, source and date.
5. Type "I'd rather make the hat", then drag "things to make yourself, at most" to 1.
6. *(Optional, needs network)* Pick United States, then "Find a live shop listing" on the hat: a live price with its capture time. Do a dry run first; skip this shot if the network is unreliable.
7. "Shopping list →": whole packs, each line with source and date.

> The reader turns the photo into parts. Anything it isn't sure about waits for you, and stays out of the total until you say so. Own the sandals? Cost zero. Then, for each part, the engine picks the cheapest way you're actually skilled enough to do. Want to make the hat yourself? Just say it. Only want to make one thing? Cap it, and the engine keeps the make that saves the most. Need a real listing? Our sourcing server finds one and stamps when it was captured.

## 1:20–1:55 App 2: Papercraft

**On screen** (`npm run dev:papercraft`, checked on the ported app):
1. Draw: click "Cyclops with a wobbly horn", then "Next: check my monster". The horn shows "?" (confidence 0.39). Click "Yes, that's right".
2. Plan: all 8 parts are Make, total $0.90. Rotate the 3D paper model.
3. Drag "Pieces to cut and fold" to 2: six parts flip to Buy (pipe cleaners, googly eyes) and the total jumps.
4. Set the age band to "Ages 5–6": the horn shows "No price" (it needs ages 7–8, and foam cones have no seeded price).
5. Tap a part to show why it was chosen. Toggle "Engine box model".
6. Print: the build steps and the A4 sheets of nets.

> Same engine, completely different app. Papercraft turns a kid's monster drawing into a paper model. Every piece is cheapest made from card, bought once and shared. Only want to cut two pieces? The rest becomes googly eyes and pipe cleaners. Too young for that fold? The engine says so, and never invents a price. Then it unfolds each piece into nets to print, cut and glue.

Avoid: one known glitch. When the body is bought, the paper preview floats the made parts. Don't film a plan with the body on Buy.

**On screen:** terminal, `git diff --stat integration -- core/`, empty output, held for two seconds.

## 1:55–2:35 How Kiro built it

**On screen:** Kiro with `.kiro/specs/skeleton/` open. Scroll the "Resolved contradictions" table in `design.md`. Then `.kiro/steering/`, then `.kiro/hooks/skeleton.json`, then a save in `packs/` that triggers the conformance hook (record this live in Kiro). Then `mcp.json` with the sourcing server.

> Our first engine traded money against time and returned a whole frontier of plans. It was hard to test and the time data was guesswork. Kiro's spec agent rewrote the plan first: it merged three old specs into one, found eighteen contradictions between them, and marked the old solver for deletion. Then we rebuilt the engine against that spec. Steering files keep every session honest: a price needs a source, a link and a date, or it isn't shown. Hooks run the conformance suite whenever a pack changes, and the sourcing MCP server is shared by Kiro and the app.

## 2:35–2:52 Proof

**On screen:** `npm run conformance -- costume` and `-- papercraft`, green. Then the broken-pack run going red, then green. Show real counts only.

> Conformance runs property-based tests against every pack. Break a rule in a pack and it goes red. Fix it and it goes green. That's how we know the skeleton holds.

## 2:52–3:00 Close

**On screen:** end card: *Ossuarium · Skeleton Key · two packs, one engine*, repo URL, then the photo credits (CC BY / BY-SA authors from `evals/costume/photos/CREDITS.md`).

> Picture in, plan out, on any pack.

---

## Shot list and recording checklist

| # | Shot | Source | Notes |
| --- | --- | --- | --- |
| 1 | Costume app, full flow | `npm run dev:costume` | Record in one take, then cut. Browser zoom 125 %, clean profile, no bookmarks bar. |
| 2 | Playground, seven panels | `npx vite apps/playground` | Slow pan left to right. |
| 3 | CLI demo | `npm run demo` | Terminal font 18 pt+, dark theme, window 100×30. |
| 4 | Papercraft full flow + 3D viewer | `npm run dev:papercraft` | Rotate the model slowly. |
| 5 | `git diff --stat integration -- core/` empty | terminal | Type it live. |
| 6 | Kiro: specs, steering, hooks, MCP | Kiro IDE | Record a hook firing on save. |
| 7 | Conformance green, red, green | terminal | Use the committed outputs in `docs/proof/` if live is slow. |
| 8 | End card + photo credits | slide | Credits are required: several photos are CC BY-SA. |

**Before recording**
- [ ] Use the **replayed** reader for the takes (deterministic), or say "AI reader" on screen if you use a live model.
- [ ] Every price on screen shows its "seeded" label. Never say "live prices", "cheapest anywhere" or any savings or accuracy number without committed output.
- [ ] No shop logos or brand names in frame. Shops appear as plain text names.
- [ ] Close `.env`, terminal history and any tab showing an API key. Paste keys off-screen, if at all.
- [ ] Royalty-free music only, or none.
- [ ] Upload to YouTube (public or unlisted, as the rules require) and check the length is under 3:00.
