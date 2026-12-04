# Skeleton Lab

A small React page to try the engine by hand. Pick a sample picture, set your skill, height, budget and how many parts you will make, and watch the plan update.

```
npm run lab         # http://127.0.0.1:5180
npm run lab:build   # output in ~/.cache/skeleton-lab-dist
```

What you can do:

- See all 7 engine steps at the top, with a count for each.
- Confirm an unsure part, mark a part as one you own, remove a part, or add one.
- Open "Why" on a part to see the options the engine dropped, and the reason.
- Hover a part or a box in the model to find the same part in the other view.

Sample pictures replay a saved reading, so no AI call is made. To add a pack, put it in the `PACKS` list in `src/App.tsx`.
