---
inclusion: manual
---
# /reconstruct-eval

Manual check of the Read and Model stages on real cases. The script `npm run eval:reconstruct` is not in `package.json` on this branch and its baseline is unverified: it comes from `origin/skeleton-papercraft` and has not been run here. If the script is missing, write "not run" and stop.

1. Run `npm run eval:reconstruct`. Copy the `PASS` line.
2. Run `npm run eval:reconstruct -- --strict`. It must exit 0 before any model task is marked done.
3. Open the contact sheets it wrote and look at every case: the picture, the target model from three angles, the built model. Passing checks with a wrong-looking picture means a check is missing: add the check, do not ignore the picture.
4. Never relax a threshold, drop a case, or edit a case's expectation to match output. A genuine eval bug is fixed in its own commit that states the bug and its evidence.
5. Report only numbers from the real output.
