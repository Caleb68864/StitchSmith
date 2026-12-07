# Spec 07 — Kit yardage: a kit file to a marker plan

Task: Feature 2 reusing the planner
Depends: 02, 04, 05
Verify: src/lib/kit/__tests__/kitYardage.test.ts
Requires: src/lib/kit/yardage.ts project/specs/reports/07.md

## Goal

`planKit(kit, options)` resolves a kit's members and runs the spec 02 planner over all of them together, so one
marker per material packs every member's pieces and the strip stock is summed across members.

## Read

- `project/specs/README.md`: `planKit`, `MarkerOptions`, `MarkerPlan` (binding); worked example.
- `src/lib/marker/plan.ts`, `nest.ts`; `src/lib/kit/resolve.ts`, `sources.ts`, `shopping.ts` (read only).

## Allowed files

- `src/lib/kit/yardage.ts` (exports `planKit` and `planResolvedKit`)
- `src/lib/kit/__tests__/kitYardage.test.ts`
- `project/specs/reports/07.md`

## Behaviour

Two exports (both binding): `planResolvedKit(members, settings, options = {})` where `settings` is
`{ fabricWidthMm?: number; napMaterialIds?: string[] }`, and `planKit(kit, options = {})`, which is
`resolveKit(kit)` (on failure `{ ok: false, error }` with the member errors joined by `; `) followed by
`planResolvedKit(members, { fabricWidthMm: kit.fabricWidthMm, napMaterialIds: kit.napMaterialIds }, options)`.
`planResolvedKit` does steps 2 to 4 below.

2. Width: `options.widthMm ?? settings.fabricWidthMm`; when neither is set return `{ ok: false, error: 'choose a
   fabric width' }`.
3. `napMaterialIds` is the de-duplicated union of `settings.napMaterialIds ?? []` and `options.napMaterialIds ?? []`;
   every other option is passed through unchanged (`widthByMaterial`, `gapMm`, `napPieceIds`,
   `defaultSeamAllowance`).
4. `planMarker(kitSources(members), merged)`; on `ok: false` return its error; on success return
   `{ ok: true, plan, members }`.
A kit with no members plans to an empty `MarkerPlan` (`materials: []`, `strips: []`, `complete: true`).

## Tests (`src/lib/kit/__tests__/kitYardage.test.ts`, first line `// @vitest-environment node`)

Tests 1, 2 and 8 call `planResolvedKit` with hand-built `ResolvedMember`s (no generator); the others use real default projects through `planKit`. Name each `test_NN_...`.

1. `test_01_members_pack_together`: members A (pieces P1 600x400, P3 1000x200) and B (piece P2 400x400), all
   `cordura-500` with no annotations, `quantity` 1, width 1000: one material marker, `lengthMm` 600,
   `utilisation` 1, and placements equal the README first table with keys `A/P1#1`, `A/P3#1`, `B/P2#1`.
2. `test_02_member_quantity`: member B with `quantity` 2 and one 400x400 piece, width 1000: two items, placements `B/P2#1` at (0,0) and `B/P2#2` at (400,0), both rotation 0, `lengthMm` 400.
3. `test_03_real_kit_sound`: default micro-rig, sling and mag-pouch projects in a kit, width from
   `WIDTH_PRESETS` 60" (1524 mm): `ok`, `plan.complete` true; for every material `checkNest(m.nest, nestItemsOf(m))`
   returns `[]`.
4. `test_04_real_kit_grain_and_nap`: on the same plan, every placement of an item with `grainAngleDeg !== null` has
   `(grainAngleDeg + rotationDeg) % 180` equal to 90; with `napMaterialIds` set to every material id found in the
   plan (run twice: first without, read ids, then with) every item's `rotationsDeg` has length 1 and every
   placement's `rotationDeg` equals it.
5. `test_05_widths`: plan the same kit at 54", 58", 60" (the three presets): all `ok`; print each total of
   `lengthMm` per material in the report; assert for each material that the 60" length is not more than the 54"
   length plus 5 percent (a wider cloth should not need meaningfully more length; the heuristic is not monotone, so
   the 5 percent margin is deliberate; if your measurement exceeds it, report the numbers and use a margin of twice
   the largest excess measured instead).
6. `test_06_strips_match_shopping`: for the real kit, each `plan.strips` entry's `totalLengthMm` equals the
   matching `buildShoppingList(members).strips` entry (same material and width).
7. `test_07_width_rules` (through `planKit` on a kit with a default sling member): neither `options.widthMm` nor `kit.fabricWidthMm` gives `ok: false` with `choose a fabric
   width`; `kit.fabricWidthMm` alone is used (`plan.materials[0].widthMm`); `options.widthMm` overrides it.
8. `test_08_nap_union` (through `planResolvedKit`): `settings.napMaterialIds: ['a']` and `options.napMaterialIds: ['b']` (members with materials
   `a`, `b`, `c`): items of a and b have one rotation, items of c four.
9. `test_09_failures`: a kit whose mag-pouch member has `inputs: {}` gives `ok: false` and the error contains the
   member's label; an empty kit with a width gives `ok: true` with empty `materials` and `strips` and `complete` true.

## Acceptance

- Verify path passes; `tsc --noEmit` clean; every numbered test exists.
- No file outside Allowed files changed.
- Report "Tests": the per-material lengths for 54/58/60 inch from test 5, and whether any default piece failed to
  fit at 54".
- Report "Roadmap text": kit yardage plans every member's pieces onto one marker per material, with the kit's nap
  materials and width, and sums strip stock across members.
