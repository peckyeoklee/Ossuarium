# For Bibi: where Skeleton Key stands (Fri 4 Dec 2026, 11:10 EST)

Deadline: **today, 2:00 PM PT (5:00 PM EST)**. All work is on branch **`rework`**, pushed to GitHub.

## What it is now (one sentence)
**Skeleton Key turns a picture of something complex into a flat-pack instruction manual.** It lists what's "in the box" (what you own, buy with a price, or make), then numbered steps, each with an exploded isometric diagram.

There are three surfaces, built on one engine:

| Surface | Folder | Where it is served |
|---|---|---|
| **Skeleton Key library page**: docs, live demo, API, conformance laws | `apps/site` | `/` |
| **Closet Necromancer**: costume or cosplay photo → costume manual | `apps/closet-necromancer` + `packs/costume` | `/costume/` |
| **Paper Haunt**: Halloween paper decorations → printable nets plus fold-and-glue steps | `apps/papercraft` + `packs/papercraft` | `/decor/` |

## What was done today
Overnight the old repo was three different demos in three styles with no clear story. Starting at 00:45 it was reworked into one product:

1. **The plan.** `.kiro/steering/north-star.md` sets the story, names, contracts and design rules, and every Kiro session loads it automatically. `docs/KIRO-HANDOFF.md` holds the exact prompts that were pasted into Kiro.
2. **Cleanup.** Cut the extra apps (ossuarium, lab, playground, hero). The old state is kept under git tag `archive/pre-rework`.
3. **Engine: the new Instruct step.** The pipeline is now 8 steps (Read → Confirm → Model → Enumerate → Decide → Assemble → **Instruct** → Verdict), and every plan now produces a `Manual`. The manual laws are checked with fast-check property tests (`core/instruct.ts`, `core/conformance/laws.ts`).
4. **Real shapes.** Parts can be a box, cylinder, cone, sphere, wedge, pyramid or a cut-out silhouette. They attach to the correct face of their parent, and mirrored pairs (wings, arms) go to opposite sides. A pumpkin is round and bat wings stick out sideways (`core/shapes.ts`).
5. **Design system.** In `ui/`: dark crypt palette with one accent per surface. `ManualView` prints on white A4 or Letter. Price source is shown in an ⓘ popover instead of engine jargon.
6. **Both apps.** Each one now ends in the flat-pack manual.
7. **Library site.** Includes a `skeleton-key` import alias and `npm run new-pack <id>` to scaffold a new pack.
8. **Deploy and docs.**
   - Deploy config: `vercel.json`, the `api/read.ts` function (the OpenRouter key stays server-side only, with a 4 MB cap and a rate limit) and a GitHub Pages workflow.
   - Docs: `docs/DEPLOY.md`, `docs/DEVPOST.md`, `docs/KIRO-WRITEUP.md`, video script v2, and screenshots in `docs/screenshots/`.

Most of the implementation was done by Kiro from spec-mode prompts (specs are in `.kiro/specs/`). Claude Code wrote the plan and the prompts, and reviewed each step.

**Health check at 11:06 EST:**
- `npm run typecheck` ✅
- `npm run lint` ✅
- `npm test` ✅ (475 passed)
- `npm run conformance -- example|costume|papercraft` ✅
- `npm run build:site` ✅

## How to test it
```sh
git clone https://github.com/peckyeoklee/ossuary- && cd ossuary-
git checkout rework
npm ci
npm run check                     # typecheck + tests
npm run conformance -- costume    # also: example, papercraft
```

Run the apps locally (each prints a localhost URL):
```sh
npm run dev:site        # library page
npm run dev:costume     # Closet Necromancer
npm run dev:papercraft  # Paper Haunt
npm run ui:preview      # design-system preview (port 5180)
```

Or build the whole site the way it gets deployed:
```sh
npm run build:site && npx serve dist   # then open /, /costume/, /decor/
npx -y -p playwright@1.57.0 node scripts/deploy-check.mjs   # automated click-through of every page
```

What to click (each flow should reach a manual in under 60 seconds):
- **Library (`/`):** click "Try it", pick a sample, and watch the parts and then the manual build. Check that the copy button on the pack code works.
- **Closet Necromancer:**
  1. Pick a sample costume and confirm any unsure parts.
  2. Set skill and budget to get the manual.
  3. Use "Change a part" (own it, make it) and check that the manual updates.
  4. Click Print.
- **Paper Haunt:** pick the bat, jack-o'-lantern or ghost to get printable sheets and fold-and-glue steps. Try Print.
- **Your own photo:** this needs an OpenRouter key, either from the server (Vercel env or `npm run reader:server` with `.env`) or pasted into the app, where it is kept in memory only. The samples never need a key.
- **Mobile:** open each page at phone width.

Report anything broken, confusing or slow, worst first.

## What's left, in order
1. **Phase 4 QA in Kiro.** In a fresh Vibe session, open the `.worktrees/main` folder and paste:
   ```
   Act as a Kiroween judge. Read #north-star.md and the Devpost criteria: Potential Impact, Technological Implementation (Kiro use), Design, Innovation, Presentation.
   Open the built site with Playwright at desktop and mobile sizes. Click every sample flow in both apps and the library demo. List anything broken, confusing, slow or off-brand, worst first, then fix the top items.
   Finish with npm run typecheck, lint, test and conformance all passing, then commit.
   ```
2. **Finish the open spec tasks.** A few tasks are still unticked (`ui` has 3; `shapes`, `paper-haunt` and `library-site` have 1 each). Paste this into Kiro:
   ```
   Go through .kiro/specs/*/tasks.md. For every unticked task, either finish it (with tests) or, if it is no longer needed after the rework in #north-star.md, mark it "won't do" with a one-line reason. Keep npm run typecheck, lint, test and conformance green. Commit: "chore(specs): close out remaining tasks".
   ```
3. **Merge `rework` into `main` and push.** The Pages workflow deploys from `main`.
4. **Make the repo public.** Check the commit author emails first (see below).
5. **Deploy.** Either:
   - **GitHub Pages:** Settings → Pages → Source: GitHub Actions. URL: `https://peckyeoklee.github.io/ossuary-/`.
   - **Vercel (also gives live photo reading):** `npx vercel login`, `npx vercel link`, `npx vercel env add OPENROUTER_API_KEY production`, then `npx vercel deploy --prod`. Put a spending cap on the OpenRouter key.
6. **Record the video.** Under 3 minutes, following `docs/VIDEO-SCRIPT.md`, then upload it to YouTube as public.
7. **Submit on Devpost.** Paste from `docs/DEVPOST.md` and `docs/KIRO-WRITEUP.md`. Add the app URL, the repo URL (must include `/.kiro` and the license) and the video.

## Watch out for
- Never write "IKEA" anywhere (third-party trademark). Say "flat-pack manual".
- The OpenRouter key must never go into the repo or the browser bundle. `.env` is git-ignored.
- **Before making the repo public:** 47 commits carry a personal email address as the author. If that address shouldn't be public, rewrite the authors before flipping the repo to public.
- The repo root folder is on the old `skeleton` branch. Work in `.worktrees/main` (branch `rework`).
