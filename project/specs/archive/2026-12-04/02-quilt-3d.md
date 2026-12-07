# Spec 02 — Top quilt 3D check (draped over a sleeper block)

Task: roadmap 10c follow-up ("no 3D tab")
Depends: none
Verify: src/generators/quilt src/components/__tests__/page-composition.test.tsx src/components/__tests__/page-error-states.test.tsx src/components/__tests__/export-matrix.test.tsx
Requires: src/generators/quilt/assembly3d.ts src/generators/quilt/__tests__/assembly3d.test.ts

## Goal

The Top Quilt page has a disabled "3D assembly" tab, because the roadmap says the cloth engine
has no lying body to drape over. The bivy already stands a box solid ("sleeper block") in the
scene, and the engine supports box colliders. Build `src/generators/quilt/assembly3d.ts`
exporting `quiltAssembly(pieces, r)`: the shell and the liner, seamed together round the
perimeter, draped over a sleeper block under light gravity. It checks the drape (how far the
quilt hangs down each side of a pad-width block) and that the two layers close round the
perimeter. It does NOT model loft, fill or baffles; the report text says so.

## Read

- `src/generators/quilt/buildPattern.ts` (`quiltGeometry(r)` returns `shell` and `liner`
  `PanelOutline`s: `finished` = the four sew-line corners in order head-left, head-right,
  foot-right, foot-left; `cx`; `yAt(y)`; `cutLength`; `cutWidth`), `geometry.ts` (`PanelOutline`),
  `types.ts` (`ResolvedInputs`: `kind`, `join_widths`, `pad_width`, `length`, `loft`,
  `footbox`, `neck`, `pad_straps`), `index.ts` (ids `SHELL_ID`, `LINER_ID`).
- `src/generators/bivy/assembly3d.ts` (box solid, pins, report), `src/generators/gaiter/assembly3d.ts`.
- `src/components/bivy/BivyPage.tsx` and `src/components/quilt/QuiltPage.tsx`.

## Allowed files

- `src/generators/quilt/assembly3d.ts` (new)
- `src/generators/quilt/index.ts` (add exports)
- `src/generators/quilt/__tests__/assembly3d.test.ts` (new)
- `src/components/quilt/QuiltPage.tsx`
- `project/specs/reports/02.md`

Must not change: `buildPattern.ts`, `geometry.ts`, `inputs.ts`, `defaults.ts`, `types.ts`,
`bom.ts`, the existing quilt tests, anything under `src/lib/` or `src/components/shared/`.

## Behaviour

`export function quiltAssembly(pieces: Piece[], r: ResolvedInputs): QuiltAssembly | null` and
`export interface QuiltAssembly { pieces: Piece[]; placements: Record<string, PiecePlacement>;
seams: SeamSpec[]; pins: PinSpec[]; solids: Solid[]; gravity: Vec3; report: string[] }`.
Also export two constants, each with a `[mock-derived]` doc comment saying the number has no
vault source and is a 3D pose, not a pattern number:
`SLEEPER_HEIGHT_MM = 200` (the block's height) and the helper `sleeperBlock(r)` returning
`{ width: r.pad_width, height: SLEEPER_HEIGHT_MM, length: r.length }` (a pad-sized block as long as
the finished quilt; the existing `pad_width` placeholder is reused, nothing is added to defaults).
`index.ts` re-exports `quiltAssembly`, the type `QuiltAssembly`, `SLEEPER_HEIGHT_MM`, `sleeperBlock`.

1. Return `null` when `r.kind === 'underquilt'` (it hangs under a hammock, not over a sleeper),
   when `r.join_widths` is true (the layers are then halves), or when `SHELL_ID` or `LINER_ID`
   is missing from `pieces`.
2. Pieces: the shell and the liner, each `quantity: 1`. Baffle and side-baffle pieces are not
   included.
3. Geometry: for each piece use `quiltGeometry(r).shell` / `.liner` (a `PanelOutline`). Flat x
   across, flat y head to foot. With `rx: -90` flat x is world x and flat y is world +z (see the
   preamble). Place each piece with `keep: true`, `rx: -90`, `dx: -o.cx` (centre line at world
   x = 0) and `dz: -(o.yAt(0) + r.length / 2)` (the finished head-to-foot centre at world z = 0).
   Heights: the liner at `dy: -(SLEEPER_HEIGHT_MM + 15)` and the shell 25 mm above it
   (`dy: -(SLEEPER_HEIGHT_MM + 40)`), so the liner is nearest the sleeper.
4. Sleeper block: one box solid, `center: [0, H / 2, 0]`,
   `half: [width / 2, H / 2, length / 2]` from `sleeperBlock(r)`. It lies along z, like the pieces.
5. Seams: four, one per side of the perimeter, joining the shell's finished edge `i` to the liner's
   finished edge `i` for `i = 0..3` (edge `i` runs from `finished[i]` to `finished[(i + 1) % 4]`),
   labelled "head", "right side", "foot", "left side" and using the default `gap`. (The foot-box
   closure, the neck channel and the pad-strap loops are not drawn; the perimeter is seamed all
   round, so the footbox is shown closed at the foot and the head is shown sewn. Say that in the
   report text.)
6. Pins: none (`[]`); the block holds the quilt up. Gravity `[0, -0.01, 0]`.
7. `report`: line 1: "The quilt (shell and liner sewn round the perimeter) is draped over a
   {pad width}" × {length}" block {SLEEPER_HEIGHT_MM/25.4}" high." Line 2: "Loft, fill and baffles are
   not modelled, so the check shows the drape and the perimeter seam only; footbox closure, neck
   drawcord and pad straps are not drawn." Line 3 (optional): the width each side hangs below the
   block's top is NOT known without a simulation, so do not state one in `report`.
8. `QuiltPage.tsx`: build `quiltAssembly` with `useMemo`/`try`/`catch`, build `pattern3d`
   `{ id: 'quilt', name: 'Top quilt', pieces: assembly.pieces }`, and pass `<FoldPreview3D pattern
   placements pins seams solids gravity initialSimulate height={560} />` as `assembly` to
   `PreviewTabs`. `unavailableReason`: when the pattern built but the assembly is null: "The 3D
   check drapes a top quilt over a sleeper block; an underquilt or a quilt joined from two widths
   is not assembled yet." When it did not build: "The 3D check needs the quilt to build; fix the
   errors first."

## Tests (`src/generators/quilt/__tests__/assembly3d.test.ts`, first line `// @vitest-environment node`)

Defaults: `makeDefaultQuiltProject().inputs` from `../../../state/useQuiltProject.js`. Build with
`buildPattern`; throw if not ok.

1. `test_01_assembles_defaults`: not null; piece ids exactly `[SHELL_ID, LINER_ID]`; one solid of kind
   `'box'`; four seams; `expectViewerMatchesHarness(asm.pieces, asm.placements)` passes.
2. `test_02_underquilt_and_joined_are_null`: `kind: 'underquilt'` gives null; `join_widths: true` gives null.
3. `test_03_build_output_unchanged`: the piece ids and count in `buildPattern(...).pieces` are the same before and
   after calling `quiltAssembly` (nothing pushed into the caller's array).
4. `test_04_sleeper_block_from_inputs`: `sleeperBlock(r)` width equals `r.pad_width`, length equals `r.length`,
   height equals `SLEEPER_HEIGHT_MM`; the assembly's box `half` agrees (width / 2, height / 2, length / 2).
5. `test_05_seams_close`: relax (spacing 40, about 500-600 iterations, the assembly's pins, gravity, solids):
   `seamResidual(world).mean` below 3 mm.
6. `test_06_stretch_and_penetration`: p99 stretch below a limit set from your measurement (the throwaway run
   measured 0.01; at most 0.05) and `maxPenetration(world)` below `world.params.thickness`.
7. `test_07_draped_over_the_block`: after relaxing, the shell's lowest point (`bounds(SHELL_ID).lo[1]`) is more than
   50 mm below the block's top (`SLEEPER_HEIGHT_MM`) (the quilt hangs down the sides), and its highest point
   is above the block's top (it rests on the block). Report both measured numbers.
8. `test_08_symmetric_about_the_centre_line`: the shell's x bounds are symmetric about 0 within 5 percent of
   the shell's cut width.
9. `test_09_other_constructions`: `construction: 'sewn_through'` (check the real value names in
   `types.ts`; use whichever is not the default) and `footbox: 'zip'` and `neck: 'drawcord'` each still
   assemble (not null) and their seams close (mean below 3 mm). Combine into one cloth run per variant;
   if that is too slow, run only `sewn_through`, and say so.

Cloth tests (5-9) get an explicit 120_000 timeout. Build one relaxed world for the defaults and reuse it
for tests 5-8.

## Page check

The three page suites named in `Verify:` must pass without editing them.

## Acceptance

- Every numbered test exists and passes; `src/generators/quilt` tests pass; the three page suites pass;
  `tsc --noEmit` clean; complete suite passes.
- No file outside Allowed files changed; the pattern, BOM, exports and defaults are unchanged.
- Report lists the measured seam residual, stretch, sag below the block's top, spacing and
  iterations, and names `SLEEPER_HEIGHT_MM` as a new `[mock-derived]` 3D pose constant (not a
  pattern number).
- Report "Roadmap text": states the quilt now has a 3D drape check over a pad-sized block (no loft, fill or
  baffles; footbox closure, neck drawcord and pad straps not drawn; underquilt and joined widths not assembled).
