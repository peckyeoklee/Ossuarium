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
There is no vision reader connected. The Read step says "No vision reader connected: add the parts yourself" and runs the engine's default confirm-all reader on the parts you type. No model is called, no SDK is added, no key is read.

| Input | What you can enter | Checked by |
|---|---|---|
| Parts list | id, category (one of the pack's), label, confidence 0 to 1, parent id (exactly one root), copies from 1, "no solid" (shape null). Edit in the table or paste JSON. | The engine: its `TreeError` / `RangeError` text is shown as it is. |
| Settings | skill 1 to 5, height in mm, budget in dollars (blank = unbounded, 0 allowed; stored as integer cents), maxMakes, own part ids | The engine (`RangeError` names the field). |
| Picture | a png or jpg file | Shown only. Nothing reads it. |
| Prices | per price key: dollars, currency, source name, URL, capture date. Labelled "seeded" (hand-copied). Blank = "no price found". | A price missing source, URL or date is refused. Prices are never estimated. |

Not accepted: time or minutes, live prices, a model reading the picture.

Confidence under 0.6 shows "?" and stays out of totals until confirmed. Exactly 0.6 passes.

Parts JSON uses the shape of core `Part` (`needsConfirm` is worked out for you):

```json
[
  { "id": "base", "category": "base", "label": "Base board", "confidence": 0.95, "parent": null, "copies": 1 },
  { "id": "body", "category": "body", "label": "Birdhouse body", "confidence": 0.6, "parent": "base", "copies": 1, "shape": null }
]
```

"Copy current parts as JSON" fills the box with your current table.
