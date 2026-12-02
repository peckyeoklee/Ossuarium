---
inclusion: always
---
# Evidence rules (non-negotiable)

- Every price shown has a **source** (shop or dataset name plus a URL), a **date** and a **currency**. If no price is found, show "no price found". Never estimate a price silently.
- Every part produced by the vision step has a **confidence** from 0 to 1. Anything under 0.6 is shown faded with a "?" and must be confirmed before solving.
- Ingredients or materials that cannot be seen in the photo (salt, butter, glue, thread) are labelled **assumed**, not given a confidence score.
- Demo data from fixtures is labelled **seeded** in the UI.
- No trademarked characters, logos or brand names in UI copy, seeded photos or the video. Shops appear as text names only.
- Never write a user count, market figure or test result into the README or UI unless it is in `docs/evidence.md` with its source.

# Child privacy (papercraft)
- Papercraft takes drawings only. No camera, no photo or file upload, no network calls. A source-scan test enforces this.
- Never put a child's face, name or school in fixtures, screenshots or the video. Real-build photos show the paper model only.
- Estimated minutes are labelled **estimated**, because they come from a model of cutting speed, not a timed class.

# Shopping listings
- A listing is one of: **live** (fetched now, shows capture time), **seeded** (copied by hand, shows capture date) or **search link** (no price, says "search on <store>").
- Keep shop attribution and tracking parameters as returned. Make no revenue or affiliate claims.
- Never store live listings beyond the source's cache limit (Shopify: 10 minutes for price).
