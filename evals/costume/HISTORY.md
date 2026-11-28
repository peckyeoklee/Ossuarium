# Costume reader eval history

One row per run. The prompt key changes whenever the reading instructions or the schema change.

| when | split | model | prompt | headline | view | recall | precision | root | parent | side | copies | unsureOnMistakes | sureOnCorrect | new | cost | note |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2026-11-26 20:26 | dev | anthropic/claude-sonnet-5.5 | d3fb261465ee | 99% | 100% | 100% | 86% | 100% | 100% | 100% | 100% | 100% | 100% | 1 | $0.0134 | smoke test, one photo |
| 2026-11-26 20:26 | dev | anthropic/claude-sonnet-5.5 | d3fb261465ee | 99% | 100% | 98% | 90% | 100% | 100% | 100% | 100% | 43% | 92% | 7 | $0.1083 | baseline: first instructions |
| 2026-11-26 20:28 | dev | anthropic/claude-sonnet-5.5 | 3127eca9c769 | 100% | 100% | 100% | 96% | 100% | 100% | 100% | 100% | 100% | 88% | 8 | $0.1236 | v2: large props you sit in; trims belong to their garment; keys rev 2 |
| 2026-11-26 20:28 | dev | anthropic/claude-haiku-5.5 | 3127eca9c769 | 99% | 100% | 94% | 97% | 100% | 98% | 100% | 100% | 50% | 92% | 8 | $0.0060 | v2 prompt, model comparison |
| 2026-11-26 20:29 | dev | google/gemini-3.8-flash | 3127eca9c769 | 99% | 100% | 96% | 100% | 100% | 96% | 100% | 100% | 100% | 100% | 8 | $0.0519 | v2 prompt, model comparison |
| 2026-11-26 20:29 | dev | anthropic/claude-sonnet-5.5 | 3127eca9c769 | 100% | 100% | 100% | 96% | 100% | 100% | 100% | 100% | 100% | 88% | 0 | $0.0000 | rescored against keys rev 3 |
| 2026-11-26 20:29 | dev | anthropic/claude-haiku-5.5 | 3127eca9c769 | 100% | 100% | 96% | 99% | 100% | 100% | 100% | 100% | 100% | 92% | 0 | $0.0000 | rescored against keys rev 3 |
| 2026-11-26 20:29 | dev | google/gemini-3.8-flash | 3127eca9c769 | 99% | 100% | 96% | 100% | 100% | 98% | 100% | 100% | 100% | 100% | 0 | $0.0000 | rescored against keys rev 3 |
| 2026-11-26 20:30 | blind | anthropic/claude-sonnet-5.5 | 3127eca9c769 | 97% | 100% | 100% | 91% | 100% | 97% | 94% | 98% | 75% | 95% | 5 | $0.0762 | final blind check, v2 prompt |
| 2026-11-26 20:30 | blind | anthropic/claude-haiku-5.5 | 3127eca9c769 | 97% | 100% | 97% | 92% | 100% | 92% | 95% | 98% | 50% | 89% | 5 | $0.0040 | final blind check, v2 prompt |
| 2026-11-27 01:47 | dev | anthropic/claude-sonnet-5.5 | 3127eca9c769 | 100% | 100% | 100% | 96% | 100% | 100% | 100% | 100% | 100% | 88% | 0 | $0.0000 | recheck from recordings |
