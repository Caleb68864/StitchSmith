## Result

complete. The two failures came from the stacked micro-rig assembly's second-magazine seam setup. Both reported failures now pass without changing their tests or the assembly-sweep thresholds.

## Files

- `src/generators/micro-rig/assembly3d.ts`
- `project/specs/reports/integration-gate1-0.md`

## Tests

- `node_modules/.bin/vitest run --reporter=dot --cache=false src/generators/micro-rig/__tests__/secondMagazine.test.ts` — `Test Files  1 passed (1)`; `Tests  8 passed (8)`.
- `node_modules/.bin/vitest run --reporter=dot --cache=false src/generators/__tests__/assembly-sweep.test.ts` — `Test Files  1 passed (1)`; `Tests  51 passed (51)`. The `.308 stacked` row measured p99 stretch `30.8%`, worst edge `105%`, seam mean `2.96 mm`, penetration `0.00 mm`.
- `node_modules/.bin/tsc --noEmit` — clean, no output.
- `node_modules/.bin/vitest run --reporter=dot --cache=false` — `Test Files  183 passed (183)`; `Tests  3404 passed (3404)`; `Duration  468.00s`.
- The second-magazine seam assertion (`test_07_seams_close_with_two_magazines`) passes at its required `< 3 mm` ceiling; the test does not print its individual 400-iteration mean. Penetration remains below cloth thickness, and the front pouch stands outside the second-magazine box.

## Decisions

- The front pouch side seams now join to the matching segment of the rear pouch side, using the same vertical length on each side. Joining the shorter front seam to the full rear seam had been adding mismatch.
- A named simulation rest gap is used for these three-layer side joins. `FRONT_POUCH_LAYER_GAP_MM` is `[mock-derived]` at `3.6 mm`; it has no vault source and applies only to the 3D cloth simulation.
- No tests or sweep ceilings were changed.

## Roadmap text

The two-deep .308 micro-rig simulation now closes its pouch side seams with the second magazine present; the shared assembly sweep reports a 2.96 mm mean seam residual and 30.8% p99 stretch. The simulation rest gap remains mock-derived pending a measured physical layer stack.

## Needs from others

none

## Not verified

The evidence is from cloth simulation in node. No browser or WebGL preview was run, and no physical sewing or visual check was performed.
