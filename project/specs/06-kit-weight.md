# Spec 06 — Kit packed weight from user-entered densities

Task: Feature 2, weight with no invented numbers
Depends: 05
Verify: src/lib/kit/__tests__/weight.test.ts
Requires: src/lib/kit/weight.ts project/specs/reports/06.md

## Goal

Compute a kit's packed weight only from densities the user typed: grams per square metre for each fabric and
grams per metre for each strip (by material and width). A missing density is reported, never defaulted. Hardware
has no density in this feature and is listed as excluded.

## Read

- `project/specs/README.md`: `KitWeight`, `KitWeightLine`, `KitDensities`, `stripKey`, `KitShoppingList`
  (binding).
- `src/lib/kit/shopping.ts` and `types.ts` (read only).

## Allowed files

- `src/lib/kit/weight.ts`
- `src/lib/kit/__tests__/weight.test.ts`
- `project/specs/reports/06.md`

## Behaviour

`computeKitWeight(list, densities)`:
- One line per `list.fabric` row (`kind: 'fabric'`, `widthMm: null`, `densityKey` = material id) and per
  `list.strips` row (`kind: 'strip'`, `widthMm`, `densityKey` = `stripKey(materialId, widthMm)`). Fabric lines first
  (material order), then strips (list order).
- A density is **valid** only when it is a finite number greater than 0 (`typeof` number). Anything else (absent,
  0, negative, `NaN`, `Infinity`, a string) means missing. `weightG` for a fabric line is `areaM2 * gsm`; for a strip
  line `lengthM * gPerM`; `null` when the density is missing. There is no fallback value of any kind.
- `totalG` is the sum of the non-null `weightG` values (0 when none). `missing` is the `densityKey`s of lines
  without a valid density, in line order. `complete` is `missing.length === 0` (an empty list is complete with
  total 0).
- Densities for keys that are not in the list are ignored.
- `hardwareExcluded`: `count` is the sum of `quantity` over `list.hardware`, `ids` their ids in order. Hardware
  never changes `totalG` or `complete`.
- `note`: the fixed text `Weight of the cut pieces and strips from the densities you entered. Bounding-box areas
  include seam allowance, so finished weight differs. Hardware is not included.`
- Pure: inputs are not mutated.

## Tests (`src/lib/kit/__tests__/weight.test.ts`, first line `// @vitest-environment node`)

Build `KitShoppingList` values by hand. Fixture list: fabric `cordura-500` (`areaMm2` 1000000, `areaM2` 1,
`pieceCount` 2) and `pu-coated` (`areaMm2` 500000, `areaM2` 0.5, `pieceCount` 1); strips `webbing-25` width 25
(`totalLengthMm` 1200, `lengthM` 1.2) and `velcro-hook` width 25 (`totalLengthMm` 200, `lengthM` 0.2); hardware
`buckle-25` x4 and `dring-25` x8. Name each `test_NN_...`.

1. `test_01_no_densities`: with empty densities every `weightG` is `null`, `totalG` 0, `complete` false, `missing`
   is `['cordura-500', 'pu-coated', 'webbing-25|25', 'velcro-hook|25']`.
2. `test_02_fabric_gsm`: `cordura-500` at 200 gsm weighs exactly 200 g; `pu-coated` at 100 gsm weighs 50 g.
3. `test_03_strip_g_per_m`: `webbing-25|25` at 10 g/m weighs 12 g (`toBeCloseTo(12, 9)`); `velcro-hook|25` at 8 g/m
   weighs 1.6 g.
4. `test_04_partial`: only `cordura-500: 200` given: `totalG` 200, `complete` false, `missing` is the other three
   keys, and the lines for them have `weightG` `null` (not 0).
5. `test_05_complete`: all four given (200, 100, 10, 8): `complete` true, `missing` `[]`, `totalG` close to 263.6
   (200 + 50 + 12 + 1.6) to 9 digits.
6. `test_06_invalid_densities_are_missing`: for each of `0`, `-1`, `NaN`, `Infinity`, `'12'` (cast to number
   through `unknown` in the test) given for `cordura-500`, the line is `null` and the key is in `missing`.
7. `test_07_unrelated_keys_ignored`: densities for `nylon-ripstop` and `webbing-99|99` change nothing in the
   result of test 1.
8. `test_08_hardware_excluded`: `hardwareExcluded` is `{ count: 12, ids: ['buckle-25', 'dring-25'] }`; `totalG` is
   the same with and without the hardware rows in the list.
9. `test_09_pure`: with `Object.freeze` applied deeply to the list and densities, the call does not throw and the
   inputs are deep-equal to copies taken before.
10. `test_10_note_and_empty`: `note` equals the fixed text; an empty list gives `lines: []`, `totalG` 0,
    `complete` true, `missing` `[]`.
11. `test_11_end_to_end`: resolve a kit of the default sling project (`makeEmptyKit`, `addMember`, `resolveKit`),
    `buildShoppingList`, compute with empty densities, read `missing`, build densities giving each missing key the
    value 1 (g/m or gsm), recompute: `complete` true and `totalG` close (9 digits) to
    `sum(areaM2 of fabric) + sum(lengthM of strips)` computed from the list.

## Acceptance

- Verify path passes; `tsc --noEmit` clean; every numbered test exists.
- No default density, anywhere. A grep of `weight.ts` for numeric literals other than 0 and 1 (and `1e6`-style
  unit factors, if any) finds none; paste the grep command and result in the report.
- Report "Roadmap text": kit weight is computed from user-entered gsm and g/m only; hardware weight is open.
