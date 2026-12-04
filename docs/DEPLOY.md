# Deploy

`npm run build:site` builds everything into `dist/`:

| Path | What |
| --- | --- |
| `/` | Skeleton Key library page (`apps/site`) |
| `/costume/` | Closet Necromancer (`apps/closet-necromancer`) |
| `/decor/` | Paper Haunt (`apps/papercraft`) |
| `/404.html` | "There's no page here", with links home and to both apps |

Every app is built with a relative base (`./`), so `dist/` works at a domain root or under a sub-path. The samples in both apps and the library demo need no key and no server.

## GitHub Pages (the static site)

Expected URL: **https://peckyeoklee.github.io/ossuary-/**

`.github/workflows/pages.yml` runs on every push to `main` (and by hand from the Actions tab). It runs `npm ci`, `npm run check`, `npm run build:site` and publishes `dist/` with `actions/upload-pages-artifact` and `actions/deploy-pages`.

**One-time step, by a repo admin:** Settings → Pages → Build and deployment → Source: **GitHub Actions**. After that, push to `main` or run the `pages` workflow by hand.

GitHub Pages only serves private repos on paid plans, so make the repo public first (or the deploy job will fail with a Pages error).

On Pages there is no server, so `/api/read` does not exist. Uploading your own photo in Closet Necromancer then shows a form asking for your own OpenRouter key (see "Reading your own photo" below).

## Vercel (static site plus the reader function)

`vercel.json` sets `buildCommand: npm run build:site`, `outputDirectory: dist`, redirects `/costume` and `/decor` to their trailing-slash form, and configures the function `api/read.ts` (Node runtime, 45 s limit). `.vercelignore` keeps `.env` and local output out of the upload.

`api/read.ts` is a thin wrapper around `server/read-api.ts`:

- `GET /api/read` answers `{"ok": true, "hasKey": boolean}`. The app asks this first.
- `POST /api/read` with `{"picture": data URL, "prompt": string}` answers the model's JSON parts, or `{"error": "..."}`.
- The key is `OPENROUTER_API_KEY` from the Vercel environment only. It is never logged, echoed or sent anywhere but OpenRouter.
- Guards: the page's `Origin` must be the deployment itself (or listed in env `ALLOWED_ORIGINS`), the picture is at most 4 MB, and each IP gets 6 readings per 10 minutes. The limit lives in the function instance's memory, so a cold start resets it.
- With no key set, `POST` answers 503 "this deployment has no reader key; paste your own OpenRouter key in the app, or use a sample", and the app falls back to the pasted-key form.

To deploy it for real (needs a Vercel login, which this branch did not do):

```sh
npx vercel login
npx vercel link                                   # once; creates .vercel/ (ignored by git)
npx vercel env add OPENROUTER_API_KEY production  # paste the key when asked; never commit it
npx vercel deploy --prod
```

Or import the GitHub repo in the Vercel dashboard; `vercel.json` supplies the build settings. Add `OPENROUTER_API_KEY` under Project Settings → Environment Variables.

### Temporary deploy made on 4 Dec 2026

`npx vercel deploy --temporary --yes` (Vercel CLI 68.6.0, no login) succeeded:

**https://rapid-beryl-08gkdno.tmp.now**

Caveats:

- It is temporary. The CLI said it expires 60 minutes after it was made (made about 10:15 EST on 4 Dec 2026), so it will be gone by the time you read this. It is proof that the build and the function deploy, not a submission URL.
- It was claimable through a one-off claim link the CLI printed. The link is not recorded here, because anyone holding it could take the deployment.
- No key is configured on it. `GET /api/read` answers `{"ok":true,"hasKey":false}`, so uploads there ask for a pasted key. Samples work with no key.

Checked on that URL with `scripts/deploy-check.mjs`: 55 checks passed, 0 failed (output in "Checks" below). With `curl`: `/`, `/costume/`, `/decor/` answer 200; `/costume` answers 308 to `/costume/`; `/nope` answers 404; a `POST /api/read` from a foreign origin answers 403 "origin not allowed"; from the deployment's own origin it answers 503 with the no-key message. A real call with a made-up key through the pasted-key form reached openrouter.ai, which answered 401; the app said "That key didn't work" and showed the key form again.

## Reading your own photo

`apps/closet-necromancer/src/readerClient.ts` picks a route each time a photo is uploaded:

1. **hosted**: a same-origin `/api/read` that says `hasKey: true` (Vercel with a key set).
2. **local**: only when the page is on `localhost`, the local reader proxy (`npm run reader:server`, port 8787) if it has a key.
3. **own key**: a key the visitor pasted into the form. It is held in a React ref in memory only (not localStorage, sessionStorage, cookies or the URL), sent only to `https://openrouter.ai/api/v1/chat/completions` straight from the browser, and forgotten on reload or "Forget it". The form says so in one line.
4. **none**: the form asks for a key. The samples always work.

Every route uses the engine's one reader (`core/readers/ai.ts`: the prompt from `buildPrompt`, the answer checked by `parseParts`). The OpenRouter call itself is `server/openrouter.ts`, shared by the browser, the local proxy and the Vercel function. Photos are shrunk in the browser to at most 1600 px on the long side as JPEG, stepping down to 1280 and 960 px if needed to stay under the 4 MB cap. The picker accepts files up to 25 MB before shrinking.

## Checks

```sh
npm run build:site
npx -y -p playwright@1.57.0 node scripts/deploy-check.mjs                 # serves dist/ under /ossuary-/ like Pages
npx -y -p playwright@1.57.0 node scripts/deploy-check.mjs https://<deploy>/  # any live deploy
```

At 1440 and 390 px it checks: the library page loads with no sideways scroll and its demo builds a manual; the app cards open `./costume/` and `./decor/`, and Closet Necromancer's footer link goes back to the library; every sample in both apps reaches a manual; an upload with no hosted reader shows the key form (and scrolls it into view on a phone), the pasted key goes only to openrouter.ai (faked in the check) and never into storage, cookies or the URL, and the photo is sent as a JPEG under 4 MB; a held key reads the next upload without asking, and "Forget it" drops it; a missing page answers 404 with a link home; and no page logs a console error or a failed request (other than the expected `/api/read` 404 on a static host).

Results on 4 Dec 2026: local copy under `/ossuary-/`: 55 passed, 0 failed. Temporary Vercel deploy: 55 passed, 0 failed.

<details><summary>Output of the check on the temporary Vercel deploy</summary>

```text
checking https://rapid-beryl-08gkdno.tmp.now/
PASS 1440: library page loads: Skeleton Key: turn a picture into a flat-pack manual
PASS 1440: library page has no sideways scroll: 0px
PASS 1440: library demo builds a manual
PASS 1440: card ./costume/ opens Closet Necromancer: https://rapid-beryl-08gkdno.tmp.now/costume/ "Closet Necromancer: a flat-pack manual for any costume"
PASS 1440: Closet Necromancer links back to the library: https://rapid-beryl-08gkdno.tmp.now/
PASS 1440: card ./decor/ opens Paper Haunt: https://rapid-beryl-08gkdno.tmp.now/decor/#/draw "Paper Haunt"
PASS 1440: Paper Haunt has no link back to the library (not required)
PASS 1440: costume "Witch on the stairs" reaches a manual: 6 steps
PASS 1440: costume manual has no sideways scroll: 0px
PASS 1440: costume "Witch in pink" reaches a manual: 7 steps
PASS 1440: costume "Vampire, wide hat" reaches a manual: 7 steps
PASS 1440: costume "Vampire, top hat" reaches a manual: 9 steps
PASS 1440: upload with no hosted reader asks for your own key
PASS 1440: key form has no sideways scroll: 0px
PASS 1440: own-key reading reaches Check the parts
PASS 1440: the key went only to openrouter.ai: 1 model calls, 0 elsewhere
PASS 1440: the key is not in storage, cookies or the URL
PASS 1440: the photo is sent as a JPEG under 4 MB: 440875 chars
PASS 1440: a held key reads the next upload without asking again
PASS 1440: "Forget it" drops the key and Cancel closes the form
PASS 1440: decor "Bat" reaches a manual: 4 steps
PASS 1440: decor manual has no sideways scroll: 0px
PASS 1440: decor "Jack-o'-lantern" reaches a manual: 4 steps
PASS 1440: decor "Ghost" reaches a manual: 4 steps
PASS 1440: decor "One-eyed monster" reaches a manual: 4 steps
PASS 1440: a missing page answers 404 with a way home: 404
PASS 1440: 404 page links home: https://rapid-beryl-08gkdno.tmp.now/
PASS 390: library page loads: Skeleton Key: turn a picture into a flat-pack manual
PASS 390: library page has no sideways scroll: 0px
PASS 390: library demo builds a manual
PASS 390: card ./costume/ opens Closet Necromancer: https://rapid-beryl-08gkdno.tmp.now/costume/ "Closet Necromancer: a flat-pack manual for any costume"
PASS 390: Closet Necromancer links back to the library: https://rapid-beryl-08gkdno.tmp.now/
PASS 390: card ./decor/ opens Paper Haunt: https://rapid-beryl-08gkdno.tmp.now/decor/#/draw "Paper Haunt"
PASS 390: Paper Haunt has no link back to the library (not required)
PASS 390: costume "Witch on the stairs" reaches a manual: 6 steps
PASS 390: costume manual has no sideways scroll: 0px
PASS 390: costume "Witch in pink" reaches a manual: 7 steps
PASS 390: costume "Vampire, wide hat" reaches a manual: 7 steps
PASS 390: costume "Vampire, top hat" reaches a manual: 9 steps
PASS 390: upload with no hosted reader asks for your own key
PASS 390: key form has no sideways scroll: 0px
PASS 390: own-key reading reaches Check the parts
PASS 390: the key went only to openrouter.ai: 1 model calls, 0 elsewhere
PASS 390: the key is not in storage, cookies or the URL
PASS 390: the photo is sent as a JPEG under 4 MB: 440875 chars
PASS 390: a held key reads the next upload without asking again
PASS 390: "Forget it" drops the key and Cancel closes the form
PASS 390: decor "Bat" reaches a manual: 4 steps
PASS 390: decor manual has no sideways scroll: 0px
PASS 390: decor "Jack-o'-lantern" reaches a manual: 4 steps
PASS 390: decor "Ghost" reaches a manual: 4 steps
PASS 390: decor "One-eyed monster" reaches a manual: 4 steps
PASS 390: a missing page answers 404 with a way home: 404
PASS 390: 404 page links home: https://rapid-beryl-08gkdno.tmp.now/
PASS no console or page errors
all passed
```
</details>

Known gaps:

- Paper Haunt has no link back to the library page (its footer names Skeleton Key in plain text). That app belongs to another workstream.
- On a host that is not `*.github.io`, the 404 page's "home" link points at `/`. That is right for Vercel and for Pages, but wrong for some other host serving `dist/` under a sub-path.
- The live reader with a real key was not run in this check (no key was used). The pasted-key path was checked against a faked OpenRouter answer and a real 401.
