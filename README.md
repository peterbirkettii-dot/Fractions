# Fraction Drills

Step-by-step fraction practice for 4th grade. Each skill is broken into its steps; every step gets its own box and its own check.
Mastery = 5 correct in a row without opening the solution (hints are fine).

- `gen.js`   builds every problem backward from its answer (answer key, hints, solution, mistake diagnosis)
- `check.js` grades one step and names the mistake
- `app.js`   page, buttons, streaks, saved progress (browser localStorage)
- `tests/test.js`  `node tests/test.js` runs 18,000 generated problems and ~8.7M wrong answers through the checker

No build step. To publish: push this folder to a GitHub repo, then Settings > Pages > deploy from the main branch root.
