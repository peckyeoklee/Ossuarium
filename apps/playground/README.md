# Skeleton playground

A small test app to try the engine by hand. It is not one of the final apps.
It imports only from `core/index.ts` and `packs/example`.

Run it from the repo root:

```
npx vite apps/playground
```

Build it (output outside the repo):

```
npx vite build apps/playground --outDir /path/outside/repo/playground-dist --emptyOutDir
```

Seven panels, left to right: Read, Confirm, Model, Enumerate, Decide, Assemble, Verdict.
Every change re-runs the pipeline in one engine session, so only changed parts re-enumerate (the counter in the header shows it).
Reader is a fixture, labelled "replayed". Prices are "seeded" demo prices.

## Your own input

Pick "Your own input" at the top. The built-in samples stay as they were.
Without the local reader server and a key, the Read step says "No vision reader connected: add the parts yourself" and runs the engine's default confirm-all reader on the parts you type. No model is called.

| Input | What you can enter | Checked by |
|---|---|---|
| Parts list | id, category (one of the pack's), label, confidence 0 to 1, parent id (exactly one root), copies from 1, "no solid" (shape null). Edit in the table or paste JSON. | The engine: its `TreeError` / `RangeError` text is shown as it is. |
| Settings | skill 1 to 5, height in mm, budget in dollars (blank = unbounded, 0 allowed; stored as integer cents), maxMakes, own part ids | The engine (`RangeError` names the field). |
| Picture | a png or jpg file | Shown. Read by a model only when you click "Read picture" (see below). |
| Prices | per price key: dollars, currency, source name, URL, capture date. Labelled "seeded" (hand-copied). Blank = "no price found". | A price missing source, URL or date is refused. Prices are never estimated. |

Not accepted: time or minutes, live prices.

Confidence under 0.6 shows "?" and stays out of totals until confirmed. Exactly 0.6 passes.

Parts JSON uses the shape of core `Part` (`needsConfirm` is worked out for you):

```json
[
  { "id": "base", "category": "base", "label": "Base board", "confidence": 0.95, "parent": null, "copies": 1 },
  { "id": "body", "category": "body", "label": "Birdhouse body", "confidence": 0.6, "parent": "base", "copies": 1, "shape": null }
]
```

"Copy current parts as JSON" fills the box with your current table.

## Reading a picture with a model

1. In one terminal, from the repo root: `npm run reader:server` (listens on 127.0.0.1:8787, this computer only).
2. In another: `npx vite apps/playground`. Open the page, pick "Your own input".
3. Paste your key in the "Reader key" box and click "Save key for this session". The box clears.
4. Upload a picture (png or jpg) and click "Read picture".

The parts appear labelled "live reading (model output)". Confidence under 0.6 is faded with "?" and stays out of totals until you confirm it.
"Use the replayed sample reading" fills the table with a recorded reading, labelled "replayed". No server or key is needed for it.

What is sent where:

| What | From | To |
|---|---|---|
| Key (once, when you click Save) | browser input | the local server's memory. Never written to disk, never logged, never sent back. The browser does not store it (no localStorage, sessionStorage, cookie or URL). |
| Picture (data URL) and the pack prompt | browser | the local server (`POST /read`), then OpenRouter (`https://openrouter.ai/api/v1/chat/completions`) with your key in the Authorization header. |
| Parts (JSON) | OpenRouter | local server, then browser. Checked as one part tree; a bad answer shows "try again or use a sample". |

A key pasted in the box is used first. If none is pasted, the server falls back to the env var `OPENROUTER_API_KEY` (see `.env.example`). "Forget" clears the pasted key. Model: constant in `server/reader-proxy.ts`, override with env `READER_MODEL`. Port: env `READER_PORT`. Only pages on `localhost` / `127.0.0.1` may call the server. Request limit: 8 MB body, 30 s model call.

Status: the proxy and reader are tested with a mocked fetch only. The real model call is **not run**.
