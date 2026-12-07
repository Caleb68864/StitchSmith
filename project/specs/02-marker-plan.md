# Spec 02 — Marker plan: rotation rules, pieces, strips, yardage

Task: Feature 1, from pieces to a per-material marker and a length to buy
Depends: 01
Verify: src/lib/marker/__tests__/plan.test.ts
Requires: src/lib/marker/rotations.ts src/lib/marker/yardage.ts src/lib/marker/plan.ts project/specs/reports/02.md

## Goal

Turn pieces (from one pattern, or from many sources for a kit) into: one marker per material (packed with
spec 01's `nest`), strip stock totals from the existing cut-list code, and lengths in metres and yards with
the length to buy. Grain and nap rules live here.

## Read

- `project/specs/README.md`: all of "Shared binding names" (names and signatures for `rotations.ts`,
  `yardage.ts`, `plan.ts` are binding), "Conventions fixed for the whole queue" and the worked example.
- `src/lib/marker/nest.ts` and `types.ts` (spec 01 wrote them; read only).
- `src/lib/pattern-engine/graph/Piece.ts`, `src/lib/pattern-engine/geometry/saBbox.ts`,
  `src/lib/pattern-engine/exports/cutList.ts` (`isStripPiece`, `stripSummary`, `StripCutEntry`).

## Allowed files

- `src/lib/marker/rotations.ts`, `src/lib/marker/yardage.ts`, `src/lib/marker/plan.ts`
- `src/lib/marker/__tests__/plan.test.ts`
- `project/specs/reports/02.md`

Must not change `nest.ts` or `types.ts` (spec 01 owns them). If they need a change, say so under "Needs from others".

## Behaviour

`rotations.ts`
- `grainAngleOf(piece)`: the `angle` of the first annotation with `kind: 'grain'` (`angle ?? 90` when the
  annotation has no angle), or `null` when the piece has none.
- `allowedRotations({ grainAngleDeg, nap })`: with a grain angle `a`, `base = (((90 - a) % 180) + 180) % 180`;
  with nap the list is `[base]`; without nap it is `[base, (base + 180) % 360]`. With no grain angle: nap gives
  `[0]`, no nap gives `[0, 90, 180, 270]`. So a grain piece is never turned off grain, a nap piece is never
  turned at all, and 180 degrees is only offered when there is no nap.

`yardage.ts`
- `MM_PER_YARD = 914.4`. `WIDTH_PRESETS`: `{id:'54', label:'54"', widthMm:1371.6}`, `{id:'58', label:'58"',
  widthMm:1473.2}`, `{id:'60', label:'60"', widthMm:1524}`.
- `mmToMetres(mm)` is `mm / 1000`; `mmToYards(mm)` is `mm / 914.4`; `buyYards(lengthMm)` is
  `Math.ceil(mmToYards(lengthMm) * 8 - 1e-9) / 8` and 0 when `lengthMm <= 0`. (The `1e-9` stops float noise
  turning exactly one yard into 1.125.)

`plan.ts`
- Pieces become instances per the README conventions: instance count is
  `quantity * (multiplier ?? 1) * (mirror && !cutOnFold ? 2 : 1)`; footprint is
  `bboxFromPieceWithSa(piece, options.defaultSeamAllowance ?? 0)`, width doubled for `cutOnFold`. A piece for
  which `isStripPiece(piece, bbox)` is true is not an instance: it goes to the strip path.
- `nap` is true when `options.napMaterialIds` contains the piece's material id (`piece.materialId ?? 'unspecified'`)
  or `options.napPieceIds` contains `piece.id`. `rotationsDeg = allowedRotations({ grainAngleDeg: grainAngleOf(piece), nap })`.
- `planMarker`: `options.widthMm` must be finite and positive, else `{ ok: false, error: 'fabric width must be a positive number of millimetres' }`.
  Group instances by material id; for each material the width is `options.widthByMaterial?.[id] ?? options.widthMm`
  (an invalid override is ignored and a warning is added); run `nest(items, width, options.gapMm ?? 0)`; fill
  `MaterialMarker` (lengths from `nest.lengthMm`, `buyYd = buyYards(lengthMm)`). Materials sorted by id. Each
  `nest.unplaced` entry adds one warning string `piece <pieceId> (<sourceLabel>) <reason>` and sets
  `complete: false`; length covers placed pieces only.
- Strips: build a `Pattern` `{ id: 'marker', name: 'marker', pieces }` from clones of the strip pieces with
  `quantity` multiplied by the source `multiplier`, call `stripSummary`, and map each entry to `StripBuy`
  (`lengthM`, `lengthYd`, `buyYd` from `totalLengthMm`). Strips are not mirrored or doubled.
- `fabricAreas(sources, options)`: no packing; per material `areaMm2 = sum(item wMm * hMm)` and `pieceCount`
  (instances), sorted by id. `stripBuys(sources, options)`: the strip part alone. `nestItemsOf(marker)`: the
  marker's items as plain `NestItem`s (`key, wMm, hMm, rotationsDeg` only).
- Never mutate the caller's pieces. Do not call `exportCutList` (its area ignores mirror and fold).

## Tests (`src/lib/marker/__tests__/plan.test.ts`, first line `// @vitest-environment node`)

Use the piece recipe from the preamble. Name each `test_NN_...`.

1. `test_01_grain_90_no_nap`: `allowedRotations({ grainAngleDeg: 90, nap: false })` is `[0, 180]`.
2. `test_02_grain_0_no_nap`: grain 0 gives `[90, 270]`; grain 45 gives `[45, 225]`; grain 180 gives `[90, 270]`.
3. `test_03_grain_with_nap`: grain 90 with nap gives `[0]`; grain 0 with nap gives `[90]`.
4. `test_04_no_grain`: no grain, no nap gives `[0, 90, 180, 270]`; no grain with nap gives `[0]`.
   `grainAngleOf` returns 90 for an annotation without `angle`, 0 for `angle: 0`, `null` for none.
5. `test_05_instances`: one source `s` with a piece `p` (100x200, quantity 3) has keys `s/p#1`, `s/p#2`,
   `s/p#3`; a `mirror: true` piece quantity 2 gives 4 instances; a `cutOnFold` piece 100x200 gives items
   200x200; a source `multiplier: 2` doubles every count; `fabricAreas` reports `areaMm2` and `pieceCount`
   consistent with these (for the 100x200 quantity 3 piece: 60000 and 3).
6. `test_06_strips`: a piece with `materialId: 'webbing-25'`, 25x300, quantity 2 and a piece
   `materialId: 'binding-tape'`, 20x1000 are not nested (no `MaterialMarker` for those materials) and appear
   in `strips` with `totalLengthMm` 600 and 1000 and `widthMm` 25 and 20; with a source `multiplier: 3` the
   webbing total is 1800. `lengthM` is 0.6 for the 600 case. Two sources each with 25x300 webbing give one
   strip entry (summed), not two.
7. `test_07_worked_plan`: README worked example as one source of three rect pieces (P1 600x400, P2 400x400,
   P3 1000x200, no annotations, material `cordura-500`), width 1000: one material marker, `lengthMm` 600,
   `lengthM` 0.6, `lengthYd` close to 0.6562 (4 digits), `buyYd` 0.75, `utilisation` 1, `complete` true, and the
   placements equal the first README table (keys `s/P1#1` and so on).
8. `test_08_worked_plan_grain`: same with P1 carrying `{ kind: 'grain', angle: 0 }`: P1 placement is rotation
   90, 400x600; `lengthMm` 800; `utilisation` 0.75; and for every placement of every marker,
   `(grainAngleDeg + rotationDeg) % 180` equals 90 for each item with a grain angle.
9. `test_09_nap_never_rotates`: width 1000, `napMaterialIds: ['velvet']`; a velvet piece 300x900 (no grain) and
   a velvet piece 900x300: every velvet placement has `rotationDeg` 0 (check the items' `rotationsDeg` is `[0]`).
   `napPieceIds: ['p9']` does the same for one piece in another material while its sibling keeps four rotations.
10. `test_10_too_wide`: width 1000, a nap piece 1200x300 (cannot rotate): not placed, `complete` false, a
    warning contains `p` (its id) and `wider than the fabric`, other pieces are still placed.
11. `test_11_two_materials_and_widths`: two materials; `widthByMaterial: { lining: 1500 }`: the lining marker's
    `widthMm` is 1500 and the other's is the base width; materials are sorted by id; `checkNest(m.nest, nestItemsOf(m))`
    returns `[]` for each (import `checkNest` from `../nest.js`).
12. `test_12_units_presets_and_invalid`: `WIDTH_PRESETS` widths are 1371.6, 1473.2, 1524 in that order with ids
    `54`, `58`, `60`; `mmToMetres(1500)` 1.5; `mmToYards(914.4)` 1; `buyYards(914.4)` 1; `buyYards(1)` 0.125;
    `buyYards(0)` 0; `buyYards(915)` 1.125. `planMarker(..., { widthMm: 0 })`, `NaN` and `-3` return `ok: false`
    with the message above. The input pieces are deep-equal to a copy taken before the call (no mutation).

## Acceptance

- Verify path passes; `tsc --noEmit` clean; every numbered test exists.
- No file outside Allowed files changed; `nest.ts` untouched.
- The grain rule is covered by tests 1-4, 8, 9: no piece with a grain angle ever gets a rotation that leaves
  it off grain.
- Report "Decisions": restate the mirror-pair and fold-doubling rules as built, and any case you resolved.
- Report "Roadmap text": the planner packs cut pieces per material with grain and nap respected and reports
  metres, yards and a buy length with strip stock; bounding-box packing only.
