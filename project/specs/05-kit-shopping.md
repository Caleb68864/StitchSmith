# Spec 05 — Kit sources and merged shopping list

Task: Feature 2, one shopping list for the whole kit
Depends: 02, 04
Verify: src/lib/kit/__tests__/shopping.test.ts
Requires: src/lib/kit/sources.ts src/lib/kit/shopping.ts project/specs/reports/05.md

## Goal

From resolved kit members build (a) the `MarkerSource`s the planner needs and (b) the merged shopping list:
webbing, Velcro and other strip stock by material, width and total length; hardware by count; fabric area per
material. Member quantities multiply everything.

## Read

- `project/specs/README.md`: shared names for specs 02, 04 and 05 (binding), "Conventions".
- `src/lib/marker/plan.ts` (`fabricAreas`, `stripBuys`, `MarkerSource`; read only), `src/lib/kit/resolve.ts`
  and `types.ts` (`ResolvedMember`; read only).

## Allowed files

- `src/lib/kit/sources.ts`, `src/lib/kit/shopping.ts`
- `src/lib/kit/__tests__/shopping.test.ts`
- `project/specs/reports/05.md`

## Behaviour

- `kitSources(members)`: one `MarkerSource` per member: `{ sourceId: member.id, label: member.label, pieces:
  member.pieces, multiplier: member.quantity }`.
- `buildShoppingList(members, options)`:
  - `fabric`: `fabricAreas(kitSources(members), { defaultSeamAllowance: options?.defaultSeamAllowance })` mapped to
    `{ materialId, areaMm2, areaM2: areaMm2 / 1e6, pieceCount }`. Strip pieces are not fabric (they are already
    excluded by `fabricAreas`).
  - `strips`: `stripBuys(...)` mapped to `KitShoppingStrip`: `kind` is `webbing` when the material id starts with
    `webbing`, `velcro` when it starts with `velcro`, `binding` when it contains `binding` or `tape`, else
    `other` (case-insensitive); `cutCount` is the sum of `cuts[].quantity` (the fixture's webbing-25 has 4); length fields from `totalLengthMm`
    (`lengthM` = mm / 1000, `lengthYd` = mm / 914.4); `trimAfterSew` and `shrinkageNote` carried over. Sorted by
    kind (webbing, velcro, binding, other), then material id, then width.
  - `hardware`: every member's hardware items merged by `id`: `quantity` is the sum of `item.quantity *
    member.quantity`; `name` is the first seen; `notes` the distinct non-empty notes in first-seen order;
    `fromMembers` the distinct member ids in order. Sorted by id.
  - Does not mutate members. An empty member list gives three empty arrays.
- `shoppingListCsv(list)`: RFC 4180 quoting (local helper). Three blocks separated by a blank line:
  `Fabric` block: header `Material,Pieces,Area (m2)`, rows `<id>,<pieceCount>,<areaM2:4dp>`;
  `Strips` block: header `Kind,Material,Width (mm),Total length (m),Total length (yd),Cuts,Note`, rows
  `<kind>,<id>,<widthMm>,<lengthM:3dp>,<lengthYd:3dp>,<cutCount>,<shrinkageNote or empty>`;
  `Hardware` block: header `Item,Name,Quantity,Notes`, rows `<id>,<name>,<quantity>,<notes joined with "; ">`.
  An empty block still prints its header. No trailing newline.

## Tests (`src/lib/kit/__tests__/shopping.test.ts`, first line `// @vitest-environment node`)

Build `ResolvedMember`s by hand from the piece recipe (no generator needed) except where stated. Name each `test_NN_...`.

Fixture: member A (`id 'A'`, label 'Rig', quantity 1) with pieces: `webbing-25` 25x300 quantity 2, and a
`cordura-500` 600x400 quantity 1; hardware `[{ id: 'buckle-25', name: 'Side-release buckle 25 mm', quantity: 2 }]`.
Member B (`id 'B'`, label 'Pouch', quantity 2) with pieces: `webbing-25` 25x300 quantity 1, `webbing-38` 38x500
quantity 1, `velcro-hook` 25x100 quantity 1, `cordura-500` 400x400 quantity 1; hardware
`[{ id: 'buckle-25', name: 'Buckle', quantity: 1, notes: 'matte' }, { id: 'dring-25', name: 'D-ring 25 mm', quantity: 4 }]`.

1. `test_01_sources`: `kitSources([A, B])` has sourceIds `A`, `B`, multipliers 1 and 2, labels `Rig`, `Pouch`, and
   the same piece arrays (same references).
2. `test_02_webbing_by_width`: strips contain `webbing-25` width 25 with `totalLengthMm` 1200 (2x300 + 2x1x300),
   and `webbing-38` width 38 with 1000; `kind` is `webbing` for both; `lengthM` 1.2 and 1.0.
3. `test_03_velcro_listed`: strips contain `velcro-hook` width 25, `totalLengthMm` 200, `kind` `velcro`, and
   `trimAfterSew` true (the existing shrinkage rule for Velcro); strips are ordered webbing-25, webbing-38, velcro.
4. `test_04_hardware_merged`: hardware has `buckle-25` quantity 4 (2 + 1x2), name from A, `notes` `['matte']`,
   `fromMembers` `['A', 'B']`; `dring-25` quantity 8, `fromMembers` `['B']`; ordered by id.
5. `test_05_fabric_area`: fabric has one row `cordura-500` with `areaMm2` 240000 + 2 x 160000 = 560000,
   `areaM2` 0.56, `pieceCount` 3 (1 + 2).
6. `test_06_quantity_multiplies`: the same kit with A's quantity changed to 3 gives webbing-25 total 1800 and
   `buckle-25` quantity 8; the input members are unchanged (deep-equal to copies taken before).
7. `test_07_empty`: `buildShoppingList([])` is `{ fabric: [], strips: [], hardware: [] }`; `shoppingListCsv` of it
   is the three headers separated by blank lines.
8. `test_08_csv`: the CSV of the fixture list contains exactly the lines `cordura-500,3,0.5600`,
   `webbing,webbing-25,25,1.200,1.312,4,long run: cut long and trim after sewing` (the existing
   `shrinkageFor` marks webbing whose longest cut, 300 mm, is over the 10 inch drawer length),
   `velcro,velcro-hook,25,0.200,0.219,2,"cut 2"" long and trim after sewing: Velcro shrinks under the stitch"`
   (the Velcro note contains a double quote, so it is quoted with the quote doubled; the Velcro cut count is
   2 because member B has quantity 2), and `buckle-25,Side-release buckle 25 mm,4,matte`. A hardware name
   containing a comma (add one to a copy of the fixture) is quoted. If a note differs from the text above because
   the existing `shrinkageFor` says something else, assert what `shrinkageFor` returns and say so in the report.
9. `test_09_real_kit`: resolve (spec 04 `resolveKit`) a kit of the default sling and the default micro-rig projects
   (built with `makeEmptyKit` and `addMember`); `buildShoppingList` gives at least one fabric row and one strip or
   hardware row; every `areaMm2` and strip `totalLengthMm` is finite and greater than 0; doubling one member's
   quantity (via `setMemberQuantity`) doubles that member's contribution: the sum of all strip totals and the
   sum of all hardware quantities increase (assert strictly greater, not an exact factor, since the other member
   is unchanged).
10. `test_10_strips_match_planner`: for the fixture, each `KitShoppingStrip.totalLengthMm` equals the matching
    `stripBuys(kitSources([A, B]))` entry's `totalLengthMm` (same material and width).

## Acceptance

- Verify path passes; `tsc --noEmit` clean; every numbered test exists.
- No file outside Allowed files changed.
- Report "Decisions": any shrinkage-note value you observed in test 8.
- Report "Roadmap text": the kit's merged shopping list (strip stock by width and length, Velcro, hardware counts,
  fabric area per material) and its CSV exist.
