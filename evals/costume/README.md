# Costume reader eval

Real cosplay photos → the AI reader → a parts tree, scored against hand-written answer keys. This is the loop for
improving the reader: change the instructions (`packs/costume/reading.ts`) or the model, rerun, compare.

```
npm run eval:costume                                # the 8 tuning photos, with the model in READER_MODEL
npm run eval:costume -- --model anthropic/claude-haiku-5.5 --note "why this run"
npm run eval:costume -- --replay                    # rescore recorded readings, no network, no cost
npm run eval:costume -- --only witch-mortar         # one photo
npm run eval:costume -- --split blind --blind-ok    # the 5 held-out photos: final check only
```

Needs `OPENROUTER_API_KEY` in `.env` (see `.env.example`). Each reading is saved under `recordings/<model>/` keyed by a
hash of the model, the prompt and the photo, so a rerun only pays for what changed. Each run appends a row to
`HISTORY.md` and writes a per-photo report to `out/` (not committed).

## What is scored
Read parts are paired with expected ones by category, then label words (with synonyms). Then:
**recall** (required parts found), **precision** (read parts that are real costume parts), **root**, **parent**, **side**,
**copies**, **view**, plus calibration: **unsureOnMistakes** (wrong or extra parts marked under 0.6, so the app asks)
and **sureOnCorrect**. The headline is the mean of view, part F1, root, parent, side and copies.

## Photos and keys
13 adult, non-trademarked costume photos from Wikimedia Commons (credits in `photos/CREDITS.md`): 8 for tuning, 5 held
out. The keys were written by Claude and **have not been reviewed by a person yet**; see `LABELLING.md` for the rules
and the top of `cases.ts` for every revision.

## Results so far (26 Nov 2026, prompt `3127eca9c769`)
| model | tuning headline | blind headline | blind recall | blind precision | cost per photo |
| --- | --- | --- | --- | --- | --- |
| anthropic/claude-sonnet-5.5 | 100% | 97% | 100% | 91% | about $0.015 |
| anthropic/claude-haiku-5.5 | 100% | 97% | 97% | 92% | about $0.001 |
| google/gemini-3.8-flash | 99% | not run | | | about $0.006 |

Sonnet on the blind set: all 5 photos had every required part and the right root; 3 of 5 had no tree mistakes.
The blind set has now been used with this prompt. Future prompt changes should be judged on new held-out photos.

## Limits
- 13 photos is small: one photo moves a field by several points.
- The tuning set is close to saturated for Sonnet. Harder photos (back views, groups, partial costumes) would show more.
- Regions (boxes) are recorded but not scored yet.
