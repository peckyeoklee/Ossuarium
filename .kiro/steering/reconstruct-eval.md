---
inclusion: manual
---
# /reconstruct-eval

Prove the picture → 3D stage on real cases (reconstruct-core Requirement 6).

1. Run `npm run eval:reconstruct`. Copy the `PASS` line.
2. Run `npm run eval:reconstruct -- --strict`. It must exit 0 before any reconstruction task is marked done.
3. Open the contact sheets it wrote and look at every case: the picture, the target model from three angles, the built model. Passing checks with a wrong-looking picture means a check is missing: add the check, do not ignore the picture.
4. Never relax a threshold, drop a case, or edit a case's expectation to match output. A genuine eval bug is fixed in its own commit that states the bug and its evidence.
