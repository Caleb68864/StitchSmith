# Spec 03 — Second magazine in the micro rig's two-deep 3D view

Task: roadmap item 4 (.308 stacked micro rig), "Left: a second magazine in the 3D view"
Depends: none
Verify: src/generators/micro-rig src/lib/cloth-engine/__tests__/patterns.test.ts src/components/__tests__/page-composition.test.tsx
Requires: src/generators/micro-rig/__tests__/secondMagazine.test.ts

## Goal

With `pocket_set: 'stacked_cells'` and `cells_deep: 2`, `stackedAssembly` in
`src/generators/micro-rig/assembly3d.ts` seams a front pouch over the rear pouch, but only ONE
magazine (`asm.object`) is in the scene, so the front pouch collapses onto the rear one. Add a
second magazine as an extra box solid in the front pouch, and pass it to the viewer.

## Read

- `src/generators/micro-rig/assembly3d.ts` (all of it; `MicroRigAssembly`, `stackedAssembly`).
- `src/lib/cloth-engine/__tests__/harness.ts` lines 55-80: how the harness places the first
  object. Its box centre is `[b.point.x + host.offsetX + dir0*(h/2+1.5), -b.point.y - host.offsetY +
  dir1*(h/2+1.5), host.offsetZ + depth/2 + 0.6]` with `dir = [direction.x, -direction.y]`.
  The viewer uses `object.lift` (4 mm here) instead of 1.5; use `asm.object.lift`.
- `src/lib/cloth-engine/__tests__/patterns.test.ts` lines 429-455 (the existing stacked test; it
  ignores `solids`, so it must keep passing unchanged).
- `src/components/micro-rig/MicroRigPage.tsx` line ~69 (the `FoldPreview3D` call; it accepts `solids`).
- `src/generators/micro-rig/types.ts` (`ResolvedInputs`: `mag.width/thickness/height`, `stack_depth`
  = n_deep x mag thickness + divider layers, `rear_cell_width`, `edge_margin`, `cells_deep`).

## Allowed files

- `src/generators/micro-rig/assembly3d.ts`
- `src/components/micro-rig/MicroRigPage.tsx`
- `src/generators/micro-rig/__tests__/secondMagazine.test.ts` (new)
- `project/specs/reports/03.md`

Must not change: `buildPattern.ts`, `index.ts`, any other test, the sweep test (spec 07 owns it),
`patterns.test.ts`, anything under `src/lib/` or `src/components/shared/`.

## Behaviour

1. Add `solids?: Solid[]` to `MicroRigAssembly` (import `Solid` and `Vec3` types from
   `../../lib/cloth-engine/index.js`).
2. In `stackedAssembly`, when the front pouch exists (`r.cells_deep === 2`), return
   `solids: [box]` where the box is the second magazine, standing flat side out like the first:
   `half = [mag.width / 2, mag.height / 2, mag.thickness / 2]`;
   `center.x` = the first object's x = `magX0 + rear_cell_width / 2` (flat x equals world x for
   this assembly; confirm against the harness formula and record it);
   `center.y` = the first object's centre y = `-cellBottom + (mag.height / 2 + object.lift)`;
   `center.z` = `0.6 + stack_depth - mag.thickness / 2`, so its front face is at `0.6 + stack_depth`.
   When there is no front pouch (1 deep) and for `mag_cells`, do not set `solids` (leave undefined).
3. `MicroRigPage.tsx`: pass `solids={assembly.solids}` to `FoldPreview3D`. Nothing else.

## Tests (`src/generators/micro-rig/__tests__/secondMagazine.test.ts`, first line `// @vitest-environment node`)

Two-deep inputs, as in `patterns.test.ts`: `{ units: 'in', panel_width_preset: 'r308_14',
pocket_set: 'stacked_cells', magazine_preset_id: 'pmag_308_20', cell_count: 2, cells_deep: 2 }`.

1. `test_01_two_deep_has_one_extra_box`: `asm.solids` has length 1 and its kind is `'box'`.
2. `test_02_box_size_is_the_magazine`: `half` equals `[width/2, height/2, thickness/2]` of `r.mag` (to 1e-6).
3. `test_03_box_x_matches_first_object`: `center[0]` equals `asm.object.base.point.x`.
4. `test_04_box_y_matches_first_object`: `center[1]` equals `-asm.object.base.point.y + r.mag.height / 2 + asm.object.lift`.
5. `test_05_front_face_at_stack_depth`: `center[2] + half[2]` equals `0.6 + r.stack_depth` (to 1e-6), and the box's
   back face (`center[2] - half[2]`) is at least the first magazine's front face, `0.6 + r.mag.thickness`.
6. `test_06_one_deep_and_mag_cells_have_no_solids`: `cells_deep: 1` stacked, and the default `mag_cells` micro rig
   (`{ units: 'in' }`), give `solids === undefined`.
7. `test_07_seams_close_with_two_magazines`: assemble as the existing stacked test does (`body` = pieces in
   placements or the host; spacing 8; `assemble(body, asm.placements, asm.seams, asm.object, 8, asm.pins ?? [],
   undefined, asm.solids ?? [])`; relax 400): `seamResidual(world).mean` below 3 mm and `maxPenetration(world)`
   below `world.params.thickness`.
8. `test_08_front_pouch_stands_round_the_second_magazine`: after that relax, `bounds(FRONT_POUCH_ID).hi[2]` is at least
   `0.6 + r.stack_depth` (the front pouch is outside the second magazine, not collapsed onto the rear one).
   Record the measured value. If the simulation does not show it, write the closest meaningful check, keep the
   measured number in the report, and set `partial` in your Result.

Cloth tests get an explicit 120_000 timeout; share one relaxed world between 7 and 8.

## Also run, do not edit

`node_modules/.bin/vitest run --reporter=dot --cache=false src/generators/__tests__/assembly-sweep.test.ts`
once. It already runs the `micro rig (.308 stacked)` case, which will now include the second
magazine (its limit is 0.36 p99 stretch). Record the case's measured stretch from the "prints the
sweep table" output. If that case fails, do NOT edit the sweep file: put the measured number and
the failing assertion under "Needs from others" (spec 07 re-baselines it) and mark the Result
`partial` only if your own tests fail.

## Acceptance

- Every numbered test exists and passes; `src/generators/micro-rig`, `patterns.test.ts` and
  `page-composition.test.tsx` pass; `tsc --noEmit` clean.
- Only the allowed files changed.
- Report lists the measured numbers from tests 7-8 and the sweep case.
- Report "Roadmap text": the two-deep stacked micro rig's 3D view now shows a second magazine in the front
  pouch; one-deep and mag-cell rigs unchanged.
