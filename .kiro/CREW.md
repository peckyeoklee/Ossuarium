# Crew bonus repo (optional, cut if behind on 1 Dec)

Best Kiro Crew App is judged only among the top 50 eligible submissions, and needs a separate GitHub repo with a newly created Crew app.

Repo `packsmith-crew`:
- `app.json` (Crew App Kit app)
- `TASK.md`: "Create `packs/<new-id>` from this taxonomy brief; done when `npm run conformance -- <new-id>` passes."
- Run with `kirocrew run TASK.md`. Task Runner tests, reviews the git diff and retries.

It is non-deterministic: pre-record the run, show the real git log of the task branch, and label it as recorded and sped up.
