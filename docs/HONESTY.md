# Honest claims

Use this as a checklist before writing the README, UI copy, the video script or a submission.

## Allowed
- "Prices are seeded or replayed, each with source, date and kind." (Say live only for a listing fetched at that moment, and show its capture time.)
- "Search links, no price" for shops without a listing.
- "Adding a pack took <real duration>" using the real measured time. A new pack is a day of work.
- "Core was unchanged: `git diff --stat core/` was empty" with the command output committed.
- "Conformance went red on a deliberately broken pack and green when fixed" with both outputs committed.
- "Tests: <number> passed" only when copied from a real, committed run. Otherwise write "not run".

## Forbidden
- "Live prices" for seeded or replayed data.
- "Cheapest in the market" or any claim about the whole market.
- "Child-safe", "COPPA compliant" or any compliance claim.
- Any Crew or hackathon status claim.
- "One minute" for a new pack.
- User counts, savings, accuracy or test numbers with no committed output behind them.
- Estimated prices shown as prices. Write "no price found".
- Trademarks or logos. Shops appear as plain text names.

## Genericity proof (T-3.4)
- [ ] Added a second pack under `packs/`.
- [ ] `git diff --stat core/` is empty.
- [ ] `npm run conformance -- <id>` is red on a deliberately broken pack. Output saved.
- [ ] The same command is green after the fix. Output saved.
