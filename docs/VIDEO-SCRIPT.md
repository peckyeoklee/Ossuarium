# Demo video v2: script and shot list (2:45)

Target 2:45, hard limit 2:50. The app is on screen from the first second. Record at 1440×900 in a clean browser profile, zoom 100%, no extensions, no notifications. Voice-over is read over the screen; no talking head.

Before recording:
- Open 3 tabs: https://peckyeoklee.github.io/ossuary-/ , `…/costume/` and `…/decor/` (or `npm run dev:site`, `dev:costume`, `dev:papercraft`). Load each once so fonts are cached.
- Open a terminal at the repo root with a large font, and an editor with `.kiro/` expanded.
- Every sample runs offline: readings are replayed and prices are seeded.

Words to avoid on screen and in the voice-over: "live prices", "IKEA", "AI magic", any number not in `docs/proof/`.

## Script

### 0:00–0:08 Hook (library page hero)
**Screen:** the library page, already open on the hero: the birdhouse manual drawing on the right.
**VO:** "Skeleton Key turns a picture of something complex into a flat-pack instruction manual: what's in the box, then numbered steps with a drawing for each."

### 0:08–0:40 Library demo (the engine itself)
**Clicks:**
1. Click **Try it**. The page scrolls to "Try it on a birdhouse" and the parts appear with their confidence numbers.
2. Point at **Hanging hook** (0.40, faded with "?"). The player on the right steps through the manual on its own.
3. Click **Confirm** on the Hanging hook row. The player jumps to the new last step.
4. Click **Birdhouse on a pole**. Point at **Perch, 0.60, Counted**.
5. Click skill **5** in the skill row. The total changes.
6. Click **Open the full manual** and scroll 2 steps.

**VO:** "This is the real engine running in the browser on a small example pack. It reads the picture into parts. Anything under 0.6 confidence waits for you; exactly 0.6 counts. Confirm the hook and it gets its own step. Change your skill and it re-decides, per part, whether you own it, buy it or make it."

### 0:40–1:15 App 1: Closet Necromancer
**Clicks** (tab `…/costume/`):
1. Click **Witch on the stairs**. "Check the parts" shows the photo with boxes and "Is the bead bracelet part of it?"
2. Click **Keep it**.
3. Click **Next: skill and budget**, then **Hot glue, foam, hand-sewing**, then **$100**.
4. Click **Make my manual**. The total and the manual cover appear.
5. In **Change a part**, click **Own it** on **Black long-sleeve dress**. The total drops.
6. Click the ⓘ next to a price to show its source and date, then press Escape.
7. Scroll to steps 1 to 4 (dress, leggings, cape, bracelet).

**VO:** "Closet Necromancer is the first app on the engine. Show it a costume and it lists every piece. Keep or drop the ones it isn't sure of, set your skill and budget, and you get a manual: what you own, what to buy and what to make, in the order you put it on. Already own the dress? Say so and the plan updates. Every price says where it came from; these are seeded demo prices."

### 1:15–1:50 App 2: Paper Haunt
**Clicks** (tab `…/decor/`):
1. Click **Bat**.
2. On "Check the parts", click **Yes, that's right** if it asks, then **Make the manual**.
3. Drag the 3D bat on the right a little to turn it.
4. Click Age **7–8**, then Height **12 cm**.
5. Scroll to steps 1 to 4: each step has the drawing and the net to cut out.
6. Scroll to the first A4 sheet.

**VO:** "Paper Haunt is the second app, for paper decorations. Pick a bat, a pumpkin, a ghost or a monster, or draw your own. It plans the parts for a child's age and the size you want, then prints the cut-out patterns at 100% on A4 card, with fold-and-glue steps. Same engine, different pack."

### 1:50–2:05 Same engine, no engine change
**Screen:** terminal.
```sh
git diff --stat e262dfa~1 e262dfa -- core/
npm run conformance -- papercraft
```
**VO:** "Both apps and the library page came in one commit that changed nothing in core: the diff is empty. Each app is a pack, and every pack has to pass the same 27 laws, run as property tests with fast-check."
**On screen:** the empty diff, then `Tests 28 passed (28)`.

### 2:05–2:35 How Kiro built it
**Screen:** editor, then terminal. About 6 seconds each:
1. `.kiro/steering/north-star.md`, scrolled to "Who owns what". **VO:** "The rework ran in Kiro CLI. One conductor session handed each workstream to a sub-agent, in parallel, and this ownership table kept them out of each other's files."
2. `.kiro/specs/instruct/requirements.md`, one EARS line with "Verified by". **VO:** "Each feature has a spec. Every requirement names the test that verifies it, and a task is ticked only when that test is green."
3. `.kiro/hooks/skeleton.json`, the `core-laws` and `spec-sync` entries. **VO:** "Hooks run the laws whenever an agent saves engine or pack code, and keep the task list honest."
4. `.kiro/steering/design-quality.md`. **VO:** "Steering loaded into every session: the story, the evidence rules and a list of what makes an interface look machine-made."
5. `.kiro/settings/mcp.json`. **VO:** "And an MCP server, find_listings, for shop listings with a source on every price."

### 2:35–2:45 Close
**Screen:** back to the library page; click **Write a pack** in the top bar to show the code tabs, then the **Apps** section with both app cards.
**VO:** "Skeleton Key. Write a pack, get a manual. The code is on GitHub."

## Shot list

| # | Time | Length | Source | Shot |
|---|---|---|---|---|
| 1 | 0:00 | 8 s | library tab | hero, still |
| 2 | 0:08 | 32 s | library tab | Try it → hook waits → Confirm → pole sample (0.60) → skill 5 → full manual |
| 3 | 0:40 | 35 s | costume tab | Witch on the stairs → Keep it → skill and $100 → Make my manual → Own it on the dress → ⓘ → steps |
| 4 | 1:15 | 35 s | decor tab | Bat → Make the manual → turn the 3D bat → age and height → steps with nets → A4 sheet |
| 5 | 1:50 | 15 s | terminal | empty `core/` diff, conformance 28 of 28 |
| 6 | 2:05 | 30 s | editor | north-star ownership table, EARS + "Verified by", hooks, design-quality, mcp.json |
| 7 | 2:35 | 10 s | library tab | Write a pack tabs, Apps cards |

Total: 2:45.

## Checks before upload
- Time each sample flow on the deployed site: `north-star.md` asks for a finished manual in under 60 s of clicking.
- No number on screen or in the voice-over that is not in `docs/proof/`.
- No third-party logos or characters in the frame (the costume photos are credited under each photo).
- Captions on. Music low or none.
