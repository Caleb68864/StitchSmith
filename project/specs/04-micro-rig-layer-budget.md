# Spec 04 — Micro rig layer budget (mag cells)

Task: roadmap engine list, "Layer budget per seam ... Other generators: declare their stacks the same way"
Depends: none
Verify: src/generators/micro-rig src/lib/pattern-engine/__tests__/seam-stack.test.ts src/components/__tests__/export-matrix.test.tsx src/lib/pattern-engine/__tests__/exports-sweep.test.ts src/generators/__tests__/inputs-review.test.ts
Requires: src/generators/micro-rig/__tests__/layerBudget.test.ts

## Goal

The Mag Pouch declares seam stacks (`cardStacks` in `src/generators/mag-pouch/buildPattern.ts`
using `pleatedCardStacks`) and shows the layer budget. The micro rig's `mag_cells` face IS the same
pleated card (`buildFacePieces` in `src/generators/micro-rig/buildPattern.ts` calls `buildPouch`
with `construction: 'pleated_card'`), but declares no stacks. Give it the same model. Only the
`mag_cells` pocket set: stacked cells and the blank panel have no sourced stack construction;
do not invent one.

## Read

- `src/lib/pattern-engine/seams/stack.ts` (read only) and `src/lib/pouch-engine/construction/pleatedCard.ts`
  `pleatedCardStacks` (read only; lines ~387-415).
- `src/generators/mag-pouch/buildPattern.ts` lines 155-190 (how it builds stacks and when it warns).
- `src/generators/micro-rig/buildPattern.ts` lines 163-186 (the card parameters used) and
  `buildWarnings` (line ~418), `src/generators/micro-rig/index.ts`.
- `src/lib/pouch-engine/construction/ConstructionStrategy.ts` (`PleatedCardParams`).

## Allowed files

- `src/generators/micro-rig/buildPattern.ts`
- `src/generators/micro-rig/index.ts`
- `src/generators/micro-rig/__tests__/layerBudget.test.ts` (new)
- `project/specs/reports/04.md`

Must not change: `stack.ts`, `pleatedCard.ts`, the mag-pouch files, existing tests, the 3D file.

## Behaviour

1. Refactor `buildFacePieces` minimally so the card parameter object it passes to `buildPouch` is
   built by one small function `faceCardParams(r): PleatedCardParams` (same values as today:
   `backHem: 1"`, `faceEndHem: 0.5"`, `faceBottomHem: 0`, `flapLength: 0`, `bottomStyle: 'cradle'`,
   `cellCount`, `cellSpan`, `facePerCell`, `cardHeight`). Output of `buildPattern` must not change.
   Check the `PleatedCardParams` type for any required field and keep whatever is passed now.
2. Export `microRigStacks(r: ResolvedInputs): SeamStack[]` (from `buildPattern.ts`, re-exported by
   `index.ts`): `[]` unless `r.pocket_set === 'mag_cells'`; otherwise
   `pleatedCardStacks(faceCardParams(r))` with no extras. (The rig's back layer takes the card's
   "back" role; the edge tape and the PALS rows of the rig are NOT counted, because no layer count
   for them is sourced. Say so in the report and in a one-line comment.)
3. In `buildWarnings`, for `mag_cells`: compute `layerBudget(microRigStacks(r))` and push one warning
   `{ id: 'layer-budget', severity: forwardOnly.length > 0 ? 'warning' : 'info', message: layerBudgetMessage(b)! }`.
   Use `field` undefined. Only when `b.seams.length > 0`.
4. Nothing else changes: no new inputs, no resolved fields, no BOM, no step changes.

## Tests (`src/generators/micro-rig/__tests__/layerBudget.test.ts`)

1. `test_01_stacks_empty_unless_mag_cells`: stacked cells and the blank panel (`pocket_set` of each; look up the
   valid names in `types.ts`) give `[]`.
2. `test_02_stacks_match_the_card_model`: for default `mag_cells` (`{ units: 'in' }`) with 4 cells, the stacks equal
   `pleatedCardStacks(...)` of the same card parameters: totals `each cell division` 3, `the outer sides` 6,
   `the bottom` 6 (face double 2 + doubled cradle strip 2 + back with its 1" hem 2). Compute expected totals
   with `stackTotal` and ALSO assert these three literal numbers; if the literal numbers differ from the model,
   trust the model, report the difference, and assert the model's numbers.
3. `test_03_one_cell_has_no_division_stack`: `cell_count: 1` gives no stack named `each cell division`.
4. `test_04_info_note_on_defaults`: default build has exactly one warning with id `layer-budget`, severity `info`,
   and its message matches `/at or under 8/`.
5. `test_05_absent_for_other_pocket_sets`: stacked cells and blank panel builds have no `layer-budget` warning.
6. `test_06_pattern_unchanged`: for default `mag_cells`, the face piece (`FACE_ID`) outline corners and the
   `panel-front` outline corners equal the literal numbers you read from a run BEFORE editing (write the
   numbers into the test; record them in the report). Do this check first, before the refactor.

## Acceptance

- Numbered tests exist and pass; all `Verify:` paths pass; `tsc --noEmit` clean; complete suite passes (the
  existing "no warnings" style tests in other files must pass unedited; if one fails because of the new
  info warning, report it under "Needs from others" with its id and stop there: do not drop the warning
  and do not edit that test).
- Report "Roadmap text": the micro rig (mag cells) now declares seam stacks from the pleated-card model and
  shows the layer budget; stacked cells and the rig's edge tape and PALS rows are not counted.
