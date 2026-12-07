# Spec 01 — Nesting core

Task: Feature 1, pure rectangle nesting
Depends: none
Verify: src/lib/marker/__tests__/nest.test.ts
Requires: src/lib/marker/types.ts src/lib/marker/nest.ts project/specs/reports/01.md

## Goal

A pure, deterministic function that packs rectangles (with a list of allowed rotations each) onto a strip of
fixed width and unbounded length, and a checker that proves a result is sound. No pieces, materials or SVG
here: only numbers. Specs 02 and onward build on it.

## Read

- `project/specs/README.md`: "Shared binding names" (types and signatures are binding),
  "Conventions fixed for the whole queue" and "Worked nesting example".
- Nothing else is needed. Do not import from `src/lib/pattern-engine`.

## Allowed files

- `src/lib/marker/types.ts` (the three interfaces `NestItem`, `NestPlacement`, `NestResult`)
- `src/lib/marker/nest.ts` (`footprint`, `nest`, `checkNest`)
- `src/lib/marker/__tests__/nest.test.ts`
- `project/specs/reports/01.md`

Must not change anything else. Do not create `plan.ts`, `rotations.ts` or any other marker file.

## The algorithm (implement exactly this)

`footprint(wMm, hMm, rotationDeg)`: the axis-aligned box of the `wMm` x `hMm` rectangle rotated by
`rotationDeg` about its centre: `w' = |w cos r| + |h sin r|`, `h' = |w sin r| + |h cos r|`, each rounded to 3
decimals (`Math.round(x * 1000) / 1000`) so that 90, 180, 270 give exact swaps.

`nest(items, widthMm, gapMm = 0)`:

1. Gap: pack in a strip of width `widthMm + gapMm`, treating every item footprint as `w + gapMm` by
   `h + gapMm`. Placements report the true `wMm` and `hMm` (without the gap), so two neighbours end up
   `gapMm` apart and an item may touch the edge `x = widthMm`.
2. Order: sort items by `wMm * hMm` descending (the rotation-0 area), then by `Math.max(wMm, hMm)`
   descending, then by `key` ascending (plain string comparison). Do not mutate the caller's array.
3. Free rectangles start as one: `{ x: 0, y: 0, w: widthMm + gapMm, h: 1e9 }`.
4. For each item, for each free rectangle in list order, for each rotation in `item.rotationsDeg` in order:
   compute the footprint (plus gap); it fits when it is no larger than the free rectangle (compare with a
   `1e-6` tolerance). The candidate is placed at the free rectangle's top-left corner. Choose the candidate
   with the smallest `y + h`, then smallest `y`, then smallest `x`, then the earliest rotation index, then
   the earliest free rectangle. If no candidate fits, the item goes to `unplaced` with a reason string
   containing the key and the text `wider than the fabric` when its narrowest allowed footprint is wider than
   `widthMm`, else `no room` (an item taller than 1e9 mm is not a case to handle).
5. After placing, split every free rectangle that overlaps the placed (gap-inflated) rectangle into up to
   four rectangles (left, right, top, bottom remainders), then drop every free rectangle that is fully
   contained in another one. (Standard MaxRects.)
6. `lengthMm` is the largest `yMm + hMm` over placements (true heights), 0 for no placements.
   `utilisation` is `sum(placement wMm * hMm) / (widthMm * lengthMm)`, 0 when `lengthMm` is 0. It is a
   bounding-box utilisation; say so in the doc comment.
7. `placements` are in placement order (the sorted order). Invalid input (non-finite or non-positive
   `widthMm`, or an item whose `wMm` or `hMm` is not finite and positive, or an empty `rotationsDeg`): never
   throw; put such an item in `unplaced` with reason `invalid item`; a bad `widthMm` puts every item in
   `unplaced` with reason `invalid width`.

`checkNest(result, items)` returns a list of problem strings, empty when sound. It reports: a placement whose
`key` is not an item key (`unknown key`); a key placed twice; a placement outside `0 <= x`, `x + w <= widthMm`
(with `1e-6` tolerance) or `y < 0` (`outside the fabric width`); two placements whose rectangles overlap by more
than `1e-6` in both axes (`overlap`, naming both keys); a placement whose `rotationDeg` is not in the item's
`rotationsDeg` (`rotation not allowed`); a placement whose `wMm`/`hMm` differ from `footprint(item, rotation)`
by more than `1e-6` (`wrong footprint`); an item that is neither placed nor in `unplaced` (`missing`).
The gap is not checked by `checkNest` except that overlap is tested on gap-inflated rectangles
(`w + result.gapMm`, `h + result.gapMm`) so that a gap violation shows up as `overlap`.

## Tests (`src/lib/marker/__tests__/nest.test.ts`, first line `// @vitest-environment node`)

Name each `test_NN_...`. Each result is asserted exactly unless it says otherwise.

1. `test_01_worked_example`: README "Worked nesting example" first table. Items P1 600x400, P2 400x400,
   P3 1000x200, each `rotationsDeg: [0, 90, 180, 270]`, width 1000. Placements equal the table (compare as
   a map by key), `lengthMm` is 600, `utilisation` is 1, `unplaced` is `[]`, `checkNest` returns `[]`.
2. `test_02_worked_example_grain`: second table. P1 has `rotationsDeg: [90, 270]`; others as before.
   Placements equal the table, `lengthMm` 800, `utilisation` 0.75, `checkNest` returns `[]`.
3. `test_03_gap`: two items `A` and `B`, each 500x500, `rotationsDeg: [0]`, width 1010, gap 10.
   A at (0,0), B at (510,0), both 500x500, `lengthMm` 500. With width 1000 and gap 10, B goes below:
   B at (0,510), `lengthMm` 1010.
4. `test_04_rotation_list_respected`: an item with `rotationsDeg: [0]`, size 900x100, and 59 more items
   from a seeded generator (below). Every placement's `rotationDeg` is in its item's `rotationsDeg`; the
   `[0]` item has `rotationDeg` 0 and footprint 900x100.
5. `test_05_property_sound`: 60 items from a deterministic generator (`let s = 12345; const rnd = () => (s =
   (s * 1664525 + 1013904223) % 4294967296) / 4294967296;`, widths and heights `50 + Math.floor(rnd() * 450)`,
   rotations alternating `[0, 90, 180, 270]`, `[0, 180]`, `[0]`), fabric width 1200. `checkNest` returns `[]`,
   `unplaced` is `[]`, `utilisation` is greater than 0 and at most 1. Print the measured utilisation in the
   report and assert `utilisation` is at least half of what you measured (and at least 0.3).
6. `test_06_too_wide_goes_unplaced`: width 1000; one item 1200x300 with `rotationsDeg: [0]`, one item
   500x500 `[0, 90]`. The wide item is in `unplaced` (reason contains its key and `wider than the fabric`);
   the other is placed; `checkNest` returns `[]`.
7. `test_07_rotates_to_fit`: width 1000; one item 1200x300 with `rotationsDeg: [0, 90]`. Placed with
   `rotationDeg` 90, footprint 300x1200, `unplaced` `[]`, `lengthMm` 1200.
8. `test_08_empty_and_invalid`: no items gives `lengthMm` 0, `utilisation` 0, empty placements and
   unplaced. Width 0, `NaN` and `-5` put every item in `unplaced` (reason contains `invalid width`) and never
   throw. An item with `wMm: 0`, and an item with `rotationsDeg: []`, go to `unplaced` with `invalid item`.
9. `test_09_deterministic`: the test_05 items packed twice are deep-equal; the same items in reversed
   order give the same placement for every key (compare as a map by key).
10. `test_10_checkNest_catches_faults`: start from a sound result of the test_01 items and mutate copies:
    move P2 to x 500 (reports `overlap` naming P2 and P1); move P2 to x 700 (`outside the fabric width`);
    set P1 `rotationDeg` 45 (`rotation not allowed`); drop P3 from placements (`missing`); duplicate P1
    (`placed twice`); change P1 `wMm` to 601 (`wrong footprint`). Each message is found with
    `toContain`/`some(...includes)`; the sound original returns `[]`.
11. `test_11_non_right_angle`: one item 100x100 with `rotationsDeg: [45]`, width 1000. Footprint is
    141.421 x 141.421 (`toBeCloseTo(141.421, 3)`), placed at (0,0), `checkNest` returns `[]`.
12. `test_12_footprint`: `footprint(600, 400, 90)` is `{ wMm: 400, hMm: 600 }`; `footprint(600, 400, 180)`
    is `{ wMm: 600, hMm: 400 }`; `footprint(600, 400, 270)` is `{ wMm: 400, hMm: 600 }`;
    `footprint(600, 400, 0)` is `{ wMm: 600, hMm: 400 }`.

## Acceptance

- Verify path passes; `tsc --noEmit` clean; every numbered test exists and is named `test_NN_...`.
- The worked example results match the README tables exactly. If a correct implementation of the stated
  algorithm cannot produce them, report the discrepancy with the numbers you got and mark Result `partial`.
- `nest.ts` imports nothing from outside `src/lib/marker/`. No React.
- Report "Tests": include the measured utilisation from test 5.
- Report "Roadmap text": the marker planner's nesting core exists, is deterministic and is checked by `checkNest`;
  it packs bounding boxes only.
