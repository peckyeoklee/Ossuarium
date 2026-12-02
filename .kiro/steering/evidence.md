---
inclusion: always
---
# Evidence rules (non-negotiable)

- Every price carries cents, **currency**, **source name**, **URL**, **capture date** and a **kind**: `live`, `seeded` or `replayed`. If no price is found, show "no price found". Never estimate a price.
- Every part from the reader has a **confidence** from 0 to 1. Strictly below 0.6 is shown faded with a "?" and must be confirmed before it counts in totals. Exactly 0.6 passes.
- Materials that cannot be seen in the picture (glue, thread, finish) are labelled **assumed**, not given a confidence score.
- Demo data from fixtures is labelled **seeded**; recorded reader output is labelled **replayed**.
- No trademarked characters or logos in UI copy, seeded images or video. Shops appear as plain text names.
- Never write a number (users, savings, accuracy, test results) into the README, docs or UI unless it comes from a committed output.
- These rules are enforced in code: `definePack` and a conformance law reject any priced option without source and date (rule (h)).

# Shopping listings
- A listing is one of: **live** (fetched now, shows capture time), **seeded** (copied by hand, shows capture date) or **search link** (no price, says "search on <store>").
- Keep shop attribution and tracking parameters as returned. Make no revenue or affiliate claims.
- Never store live listings beyond the source's cache limit (Shopify: 10 minutes for price).

# App-level rules (later, not part of the skeleton)
Child privacy for the papercraft app (see `.kiro/specs/monster-papercraft/`):
- Papercraft takes drawings only. No camera, no photo or file upload, no network calls. A source-scan test enforces this.
- Never put a child's face, name or school in fixtures, screenshots or the video. Real-build photos show the paper model only.
