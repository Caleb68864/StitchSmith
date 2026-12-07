# Spec 05 — Organizer hems through the Hem primitive

Task: roadmap engine list, "Hem primitive ... The organizer and the mag-pouch card still compute their hems inline"
Depends: none
Verify: src/generators/organizer src/components/__tests__/export-matrix.test.tsx src/lib/pattern-engine/__tests__/exports-sweep.test.ts
Requires: src/generators/organizer/__tests__/hemGolden.test.ts src/generators/organizer/__tests__/__snapshots__/hemGolden.test.ts.snap

## Goal

A pure refactor. The Tactical Organizer computes its body and panel hems inline (cut = finished +
hem, mark = 2 x hem, production floor, fold lines). Move that onto the Hem primitive
(`src/lib/pattern-engine/primitives/hem.ts`: `resolveHem`, `hemmedCut`, `hemLines`) so the
numbers live in one place. **The generator's output must not change**: same resolved numbers,
same fold-line coordinates, same cut sizes. This is a behaviour-preserving change proven by a
snapshot taken BEFORE you touch the source.

## Read

- `src/lib/pattern-engine/primitives/hem.ts` (read only; the whole file) and its tests
  `src/lib/pattern-engine/__tests__/` (search `hem`).
- `src/generators/organizer/inputs.ts` (`resolveInputs`: `body_hem`, `panel_hem`, `*_hem_mark`,
  `body_cut_length`, `panel_cut_height`, the production floor), `defaults.ts`
  (`PRODUCTION_HEM_MIN_MM`), `buildPattern.ts` (`buildBody` ~lines 32-100, `buildPanel` ~lines 102-125),
  `types.ts` (do not edit; the resolved field list stays as it is).
- Existing tests: `__tests__/buildPattern.test.ts`, `__tests__/review.test.ts`
  (it filters `body.paths` by `/-hem-/` and expects exactly 2 for a bifold: keep every path id).

## Allowed files

- `src/generators/organizer/inputs.ts`
- `src/generators/organizer/buildPattern.ts`
- `src/generators/organizer/__tests__/hemGolden.test.ts` (new)
- `src/generators/organizer/__tests__/__snapshots__/hemGolden.test.ts.snap` (written by vitest)
- `project/specs/reports/05.md`

Must not change: `types.ts`, `defaults.ts`, `assembly3d.ts`, `bom.ts`, existing tests, the Hem primitive.

## Procedure (follow in this order)

1. **Golden first.** Write `hemGolden.test.ts` and run it ONCE on the unmodified source so vitest writes the
   snapshot file. Do not use `-u` or `--update` ever. The test builds the pattern for these input sets (all
   with `units: 'in'` unless stated): default; `bifold: true`; `production_mode: true`; `body_hem: 0.75,
   panel_hem: 0.5`; `mm`-unit input `{ units: 'mm', body_hem: 20, panel_hem: 8 }`. For each it records
   `normalise(result)` via `expect(...).toMatchSnapshot()`, where `normalise` returns, for the resolved
   inputs, every key of `resolveInputs(inputs)` that is a number (rounded to 6 decimals), and for each piece
   `{ id, name, quantity, paths: [{ id, label, closed, edges: [{ kind, role, start: {x,y}, end: {x,y} }] }],
   seamAllowanceValues: sorted array of the values }` with coordinates rounded to 6 decimals and NO edge
   `id` fields and no `seamAllowances` keys (edge ids come from a counter, so they may legitimately shift).
2. Refactor `inputs.ts`: resolve each hem with `resolveHem({ depth, productionMode: production_mode,
   productionMinimum: PRODUCTION_HEM_MIN_MM })`; use `.value.depth`, `.value.markFromRaw` for the mark, and
   `hemmedCut(finished, hem, hem)` for `body_cut_length` (single: `4*pocket_height` bifold or
   `2*pocket_height` otherwise, as the current code) and `hemmedCut(pocket_height, panelHem)` for
   `panel_cut_height`. **`resolveInputs` must never throw** (a hand-edited file can hold junk; see the
   comment in the file): if `resolveHem` returns `ok: false` or the depth is not finite, fall back to the
   number the old code used. Every resolved number must stay bit-identical (the snapshot proves it).
3. Refactor `buildBody` and `buildPanel`: get each fold line from `hemLines` (finished edge = the line at
   `y = hem` from the top, and `y = L - hem` from the bottom; `outward` is `(0,-1)` at the top and `(0,1)`
   at the bottom; `finished` is the full-width line `[ {x:0,y}, {x:W,y} ]`; use a throwaway `eid` that
   is the same generator `eid` you already have). From `hemLines(...).paths` keep ONLY the `role: 'fold'`
   path and then set its `id` and `label` back to exactly what the code wrote before (`${BODY_ID}-hem-${i}`,
   the old label text for hem 0 and `undefined` for hem 1; `${PANEL_ID}-hem` and its label). Keep drawing
   the mark ticks (15 percent at each end) exactly as now but positioned from `hem.markFromRaw`
   (top) and `L - hem.markFromRaw` (bottom): the primitive's mark is a full-width line and this spec does
   not change the drawing. When `hem.depth === 0` `hemLines` returns no fold path: in that case keep drawing
   the old zero-length-depth line exactly as the old code did (so the snapshot cases stay equal).
4. Run the snapshot test again: it must pass with NO snapshot change (`git diff` on the `.snap` file shows
   nothing after step 1's write, and the report says so). If it differs, your refactor changed behaviour:
   fix the refactor, never the snapshot.

## Tests (`hemGolden.test.ts`)

1. `test_01_golden_default`: snapshot of the default build.
2. `test_02_golden_bifold`: snapshot with `bifold: true`.
3. `test_03_golden_production_mode`: snapshot with `production_mode: true`.
4. `test_04_golden_custom_hems_in`: snapshot with `body_hem: 0.75, panel_hem: 0.5`.
5. `test_05_golden_custom_hems_mm`: snapshot with the mm inputs above.
6. `test_06_resolve_never_throws`: `resolveInputs` of `{ body_hem: -1 }`, `{ body_hem: NaN }`, and
   `{ panel_hem: Infinity }` do not throw and give finite numbers for `body_cut_length` and `panel_cut_height`
   (compare with the values the pre-refactor code gives; compute them from a run before step 2 and write them
   in as literals, or if a value is NaN before and after, assert exactly that).
7. `test_07_uses_the_primitive`: a source-level guard: `readFileSync` of `inputs.ts` contains `resolveHem` and
   `hemmedCut`, and `buildPattern.ts` contains `hemLines`. (A cheap guard that the refactor happened.)

## Acceptance

- Seven tests exist and pass; the snapshot file was written before the refactor and unchanged by it; all
  `Verify:` paths pass; `tsc --noEmit` clean; complete suite passes.
- `src/generators/organizer/__tests__/review.test.ts` and `buildPattern.test.ts` pass unedited.
- Report states: the snapshot's first-write happened before any source edit (what you ran, in order), the
  decisions about zero depth and about keeping the mark ticks, and any old test you had to leave alone.
- Report "Roadmap text": the organizer's hems now resolve and draw through the Hem primitive with identical
  output (golden snapshot); the mag-pouch card is spec 06's.
