# Spec 06 — Pleated-card hems through the Hem primitive

Task: roadmap engine list, "Hem primitive ... the mag-pouch card still compute their hems inline"
Depends: none
Verify: src/lib/pouch-engine src/generators/mag-pouch src/generators/micro-rig src/lib/pattern-engine/__tests__/seam-stack.test.ts src/lib/fold-engine src/lib/pattern-engine/__tests__/exports-sweep.test.ts
Requires: src/lib/pouch-engine/__tests__/pleatedCardHemGolden.test.ts src/lib/pouch-engine/__tests__/__snapshots__/pleatedCardHemGolden.test.ts.snap

## Goal

A pure refactor, same style as spec 05, for `src/lib/pouch-engine/construction/pleatedCard.ts`: the back
panel's four hems (`backHem`), the face's two end hems (`faceEndHem`) and the AK bottom hem
(`faceBottomHem`) are computed inline (cut = finished + 2 x hem, fold lines at the hem depth). Move
the numbers to `resolveHem` / `hemmedCut` and the fold lines to `hemLines`. **Output must not change.**
The owner has open questions about which construction gets a hemmed mouth and which way the hem goes
("Mag pouch 4"): you are not touching those; you change no hem, only where the numbers come from.

## Read

- `src/lib/pattern-engine/primitives/hem.ts` (read only).
- `src/lib/pouch-engine/construction/pleatedCard.ts`: `pleatedCardGeometry` (~line 62), `buildBackPanel`
  (~line 120), `buildFacePanel` (~line 190). `ConstructionStrategy.ts` (`PleatedCardParams`).
- `src/lib/pouch-engine/__tests__/pleatedCard.test.ts` (existing; it checks ids such as `bottom-hem`, "four hem
  folds", dimensions 20.5" x 11" and 14" x 7.5"); `src/generators/mag-pouch/__tests__/` and
  `src/generators/micro-rig/` use the card too.

## Allowed files

- `src/lib/pouch-engine/construction/pleatedCard.ts`
- `src/lib/pouch-engine/__tests__/pleatedCardHemGolden.test.ts` (new)
- `src/lib/pouch-engine/__tests__/__snapshots__/pleatedCardHemGolden.test.ts.snap` (written by vitest)
- `project/specs/reports/06.md`

Must not change: `ConstructionStrategy.ts`, the existing pleated-card tests, `hem.ts`, the Mag Pouch and
micro-rig generators, `stack.ts`.

## Procedure (follow in this order)

1. **Golden first.** Write the test and run it once on the unmodified source so vitest writes the snapshot.
   Never use `-u` / `--update`. Build with `buildPouch` from `../index.js` (see how `pleatedCard.test.ts` calls
   it and copy a spec object) for these card parameter sets: the SOE 4-pack in that test; a one-cell card;
   a card with `faceBottomHem > 0` (the AK hem); a card with `flapLength > 0` (lid); a card with
   `bottomStyle: 'pleat'` and one with `'open'`; a card with `hourglassInset > 0`. Record
   `normalise(result.pattern.pieces)`: per piece `{ id, name, quantity, paths: [{ id, label, closed, edges:
   [{ kind, role, start, end }] }], annotations (as is), seamAllowanceValues: sorted values }`, coordinates
   rounded to 6 decimals, NO edge `id` fields, no `seamAllowances` keys; plus `result.warnings` and the step
   ids and titles. `expect(...).toMatchSnapshot()`.
2. In `pleatedCardGeometry`, use `resolveHem({ depth })` for `backHem`, `faceEndHem`, `faceBottomHem` (single
   fold, no production floor: the card's values are already final) and `hemmedCut(...)` for `backCutW`,
   `backCutH` and `faceCutW` (note `faceCutW` also adds `2 * hourglassInset` and `backCutH` adds
   `flapLength`: add those outside `hemmedCut`). `pleatedCardGeometry` must not throw on a bad value that
   it did not throw on before: if `resolveHem` fails, fall back to the raw number. Keep every exported
   name and the `PleatedCardGeometry` fields as they are.
3. In `buildBackPanel` and `buildFacePanel`, get each hem's fold line from `hemLines`, keep ONLY the path with
   `role: 'fold'`, and restore the old `id` (`hem-top`, `hem-bottom`, `hem-left`, `hem-right`, `bottom-hem`) and
   the old `label` (the label only on the first one, as now). The primitive's mark line is NOT added (the card
   draws no full-width mark; it draws notch ticks, which stay as they are). When a hem depth is 0, keep the
   old `line(...)` call so output stays equal (`hemLines` draws nothing at depth 0).
4. Run the golden test again: no snapshot change. If it differs fix the refactor, never the snapshot.

## Tests (`pleatedCardHemGolden.test.ts`)

1. `test_01_golden_soe_four_pack`
2. `test_02_golden_one_cell`
3. `test_03_golden_ak_bottom_hem`
4. `test_04_golden_lid_flap`
5. `test_05_golden_pleat_bottom`
6. `test_06_golden_open_bottom`
7. `test_07_golden_hourglass`
8. `test_08_geometry_numbers`: `pleatedCardGeometry` of the SOE 4-pack gives `backCutW` 14", `backCutH` 7.5", `faceCutW` 20.5",
   `faceCutH` 11" (in mm, 1e-6), matching the existing test's literals.
9. `test_09_uses_the_primitive`: source guard: `pleatedCard.ts` contains `resolveHem`, `hemmedCut` and `hemLines`.

## Acceptance

- Nine tests exist and pass; snapshot written before the refactor, unchanged by it; all `Verify:` paths pass;
  `tsc --noEmit` clean; complete suite passes.
- Existing pleated-card, mag-pouch and micro-rig tests pass unedited.
- Report lists the order of what you ran, the zero-depth decision, and the "Roadmap text": the pleated card's
  hems now resolve and draw through the Hem primitive with identical output (golden snapshot); the roadmap's
  note that both still compute hems inline can be struck.
