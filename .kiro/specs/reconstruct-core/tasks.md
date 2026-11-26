# Tasks: reconstruct-core

- [ ] 1. Add `Form`, `Claim.from`, `Placement.form/outline`, `ShapePrior`, `Solid3D`, `Model3D` to `core/types.ts`; pack fields `shapes`, `reading`, `target`, `realise`, `cases` with `definePack` validation. _Req 1, engine-core 12_
- [ ] 2. `core/reconstruct.ts` with property tests for Requirement 4 laws on generated trees. _Req 4_
- [ ] 3. `core/fuse.ts` with order-independence and precedence properties. _Req 3, engine-core 11.3–11.5_
- [ ] 4. `core/readers/ai.ts`: request builder, schema from the pack, `parseReading`, timeout, `replay`. _Req 2, engine-core 11.1–11.2, 11.6_
- [ ] 5. Conformance: run Requirement 4 laws on every pack's cases and fixtures. _Req 4_
- [ ] 6. Migrate papercraft: shape priors, reading instructions, `realise`, its 16 drawings as cases; delete its own placement code. _Req 4, 5_
- [ ] 7. Reader eval with recorded readings, per-field accuracy, contact sheets. _Req 5_
- [ ] 8. Costume pack: shape priors, reading instructions, 8+ reference cases with recorded AI readings. _Req 5_
- [ ] 9. Independent visual review of every case; record the result in `evals/reconstruct/REVIEW.md`. _Req 6.3_
- [ ] 10. Browser timing for the solver (engine-core 5.9) and for reconstruction of 40 parts.
