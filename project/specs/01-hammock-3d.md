# Spec 01 — Hammock 3D check (hung from two points)

Task: roadmap 10b follow-up ("3D (above)")
Depends: none
Verify: src/generators/hammock src/components/__tests__/page-composition.test.tsx src/components/__tests__/page-error-states.test.tsx src/components/__tests__/export-matrix.test.tsx
Requires: src/generators/hammock/assembly3d.ts src/generators/hammock/__tests__/assembly3d.test.ts

## Goal

The Hammock page has a disabled "3D assembly" tab that says the cloth engine cannot gather an
end into a point. That is no longer true: the cloth engine already supports a long edge seamed
to a short one (a gathered seam; the pleated face bottom uses it). Build
`src/generators/hammock/assembly3d.ts` exporting `hammockAssembly(pieces, r)` that hangs the
hammock body from two hang points and lets it sag under light gravity, and wire it into the
Hammock page.

## Read

- `src/generators/hammock/buildPattern.ts` (`bodyGeometry(r)`: `endX` gives the flat x of each
  finished end, `cutLength`, `cutWidth`; `BODY_ID`; `NET_ID`), `types.ts` (`ResolvedInputs`:
  `length`, `cut_length`, `cut_width`, `ridgeline_length`, `ridgeline_pct`, `end_style`,
  `layers`, `join_widths`, `bug_net`), `index.ts`.
- `src/generators/bivy/assembly3d.ts` (a hand-built 3D-only piece, seams, pins, report text)
  and `src/generators/gaiter/assembly3d.ts` (shorter, same shape); their tests.
- `src/components/bivy/BivyPage.tsx` (how a page wires `FoldPreview3D`) and
  `src/components/hammock/HammockPage.tsx` (what you change).
- `docs/plans/2026-09-11-pattern-roadmap.md` lines 407-455 (the hammock section, for the
  wording of the "No 3D tab (recorded)" paragraph). Read only; spec 99 edits it.

## Allowed files

- `src/generators/hammock/assembly3d.ts` (new)
- `src/generators/hammock/index.ts` (add the two exports below)
- `src/generators/hammock/__tests__/assembly3d.test.ts` (new)
- `src/components/hammock/HammockPage.tsx`
- `project/specs/reports/01.md`

Must not change: `buildPattern.ts`, `inputs.ts`, `defaults.ts`, `types.ts`, `bom.ts`, the
existing `buildPattern.test.ts`, anything under `src/lib/` or `src/components/shared/`, the
sweep test (spec 07 adds the sweep case).

## Behaviour

`export function hammockAssembly(pieces: Piece[], r: ResolvedInputs): HammockAssembly | null`
and `export interface HammockAssembly { pieces: Piece[]; placements: Record<string, PiecePlacement>;
seams: SeamSpec[]; pins: PinSpec[]; solids: Solid[]; gravity: Vec3; report: string[] }`.
Also export the two helper-piece ids as `HANG_A_ID = 'hammock-hang-a'` and
`HANG_B_ID = 'hammock-hang-b'`. `index.ts` re-exports `hammockAssembly`, the type
`HammockAssembly`, `HANG_A_ID` and `HANG_B_ID`.

1. Return `null` when `r.join_widths` is true (the body is then two half pieces; not assembled
   in this spec) or when the `BODY_ID` piece is missing from `pieces`.
2. Pieces: the body piece (one copy, `quantity: 1`, even when `layers` is 2 or the net exists)
   and two 3D-only helper pieces `HANG_A_ID` and `HANG_B_ID`, each a closed 60 mm x 60 mm
   square standing for a hang point (the gathered end pulled into a bight). They are not part
   of `buildPattern` output. The bug net (`NET_ID`) is not assembled: leave it out and say so in
   the report text when `r.bug_net` is true.
3. Placement: body `rx: -90`, `keep: true`, centred across z (`dz: -cutWidth / 2`). The two hang
   squares `rx: -90`, `keep: true`, at the body's mid-height (z centred on 0), at x positions
   `ridgeline_length` apart and centred on the body's finished length: the first at
   `endX[0] + (r.length - r.ridgeline_length) / 2`, the second `r.ridgeline_length` further on
   (use `bodyGeometry(r).endX`; check that `endX[1] - endX[0]` equals `r.length` and record it).
   All three at world height 0 (no `dy`).
4. Seams (two): the body's finished end line at `x = endX[0]`, from `y = 0` to `y = cutWidth`,
   seamed to the first square's full edge on its inner side; likewise `endX[1]` to the second
   square. (For channel ends the channel allowance beyond the finished end hangs free as a tail;
   for whipped ends it is the whip tail. Both are fine for this check.) Use the default `gap`.
5. Pins: both squares fully pinned (`rect` slightly larger than the square, inside its flat
   coordinates, covering more than one mesh cell at the spacing you choose; spacing is passed by
   the caller, so make the pin the whole square plus 1 mm margin).
6. Solids: none (`[]`). Gravity: `[0, -0.01, 0]` like the other checks.
7. `report` (array of strings, plain English, inches with `(mm / 25.4).toFixed(1)` style like the
   bivy): line 1 says the body is hung from two points `ridgeline` apart (the structural
   ridgeline, as a percentage of the length), with the ends gathered to a point; line 2 says the
   check shows the lay and the sag only: no occupant, no suspension, no ridgeline cord is drawn;
   when `bug_net` add "The bug net is not drawn."; when `layers === 2` add "One layer is drawn
   for the two."
8. `HammockPage.tsx`: build the assembly with `useMemo` in a `try/catch` returning null like
   `BivyPage.tsx`, build `pattern3d` as `{ id: 'hammock', name: 'Hammock', pieces: assembly.pieces }`, and
   pass `assembly={... <FoldPreview3D pattern placements pins seams solids gravity initialSimulate height={560} /> ...}`
   to `PreviewTabs`. Replace `unavailableReason` with one that is true now: when the pattern built
   but the assembly is null say "The 3D check hangs one body; a hammock joined from two widths
   is not assembled yet." and when it did not build say "The 3D check needs the hammock to
   build; fix the errors first."

## Tests (`src/generators/hammock/__tests__/assembly3d.test.ts`, first line `// @vitest-environment node`)

Use the default project inputs (`makeDefaultHammockProject().inputs` from
`../../../state/useHammockProject.js`) unless stated. Build with `buildPattern`; throw if not ok.

1. `test_01_assembles_defaults`: the assembly is not null; its piece ids are exactly
   `[BODY_ID, HANG_A_ID, HANG_B_ID]`; `placements` has an entry for each; `report.length >= 2`;
   `expectViewerMatchesHarness(asm.pieces, asm.placements)` passes.
2. `test_02_joined_widths_is_null`: `join_widths: true` gives `null`.
3. `test_03_build_output_unchanged`: after calling `hammockAssembly`, the `pieces` array given in
   and the piece count and ids of `buildPattern(...).pieces` are unchanged (no helper piece was
   pushed into it).
4. `test_04_seams_close`: relax (spacing 40, about 500 iterations, `assemble` with the assembly's
   pins, gravity and solids): `seamResidual(world).mean` is below 3 mm.
5. `test_05_stretch_bounded`: p99 stretch (`stretchReport(world, 0.99).value`) below a limit set
   from your measurement (the throwaway run measured 0.04; the limit must be at most 0.10).
6. `test_06_hang_points_a_ridgeline_apart`: after relaxing, the x distance between the centres
   of the two squares' bounds (`bounds(HANG_A_ID)`, `bounds(HANG_B_ID)`) equals
   `r.ridgeline_length` within 2 percent (they are pinned, so this is exact up to mesh offsets).
7. `test_07_body_sags_below_the_hang_points`: the lowest point of the body (`bounds(BODY_ID).lo[1]`)
   is at least 30 mm below the hang height (0), and no more than the body length / 2 below it
   (not collapsed). Report the measured sag.
8. `test_08_whipped_ends`: `end_style: 'whipping'` also assembles and its seams close (mean < 3 mm).
9. `test_09_two_layers_and_net`: `layers: 2, bug_net: true` assembles with the same three piece ids
   and the report mentions the net and the layers (regexes `/net/i` and `/layer/i`).
10. `test_10_ridgeline_sets_the_hang_distance`: with `ridgeline_pct: 78` and `ridgeline_pct: 88` the
    two assemblies' hang squares are `0.78 * r.length` and `0.88 * r.length` apart in x (read the
    placements' `dx` difference; no simulation needed), each within 1 mm.

Mark tests 4-8 as cloth tests (timeout 120_000 each). To save time, build one relaxed world for
defaults and reuse it for tests 4-7.

## Page check

`node_modules/.bin/vitest run --reporter=dot --cache=false src/components/__tests__/page-composition.test.tsx
src/components/__tests__/page-error-states.test.tsx src/components/__tests__/export-matrix.test.tsx`
must still pass without editing those files. The viewer is WebGL-gated and lazy; the pages render
without a canvas in jsdom (as for the bivy).

## Acceptance

- Every numbered test exists and passes; `src/generators/hammock` tests all pass; the three page
  suites pass; `tsc --noEmit` is clean; the complete suite passes.
- `buildPattern`, the BOM, exports and defaults are byte-for-byte unchanged (no file outside
  Allowed files changed).
- The report lists the measured seam residual, p99 stretch, sag in mm, spacing and iteration count.
- Report "Roadmap text": states the hammock now has a 3D check hung from two points a ridgeline
  apart (no occupant, no suspension, no net, joined widths not assembled), and replaces the
  "No 3D tab (recorded)" paragraph's claim.
