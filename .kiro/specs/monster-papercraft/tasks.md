# Tasks: monster-papercraft

- [ ] 1. Pack `packs/papercraft/`: taxonomy, tiers, difficulty (age bands), objective, theme, fixtures. _Req 3, 7_
- [ ] 2. Nets for box, pyramid, triprism, hexprism and cutout, with tabs and joins; net properties. _Req 4.1–4.3, 6.1_
- [ ] 3. Adapter: strokes → parts, shape hint, confidence, face art. _Req 2_
- [ ] 4. `judge`: options per part, simplification cost, estimated minutes, small-face exclusion. _Req 3_
- [ ] 5. Packing onto A4 and `verdict`. _Req 4_
- [ ] 6. Run conformance for `papercraft`. _pack-contract Req 3_
- [ ] 7. App: draw, check parts, plan (frontier chart, lesson slider, explain), print with SVG sheets and JSON export. _Req 5, 6_
- [ ] 8. Privacy source-scan test and privacy line. _Req 1_
- [ ] 9. Check 3+ tier changes across the lesson slider on each seeded monster. _Req 5.3_
- [ ] 10. Real build: print one seeded monster, build it, photograph the model (no children in frame). Record time and sheet count in `docs/evidence.md`.
- [ ] 11. Optional, off by default: an uploaded-drawing adapter through a vision model, behind a teacher-only switch, drawings only.
- [ ] 12. 3D paper preview: `previewSolids` in the pack, `MeshView` in `apps/hero`, shown on the Plan screen and updated live. _Req 8_
