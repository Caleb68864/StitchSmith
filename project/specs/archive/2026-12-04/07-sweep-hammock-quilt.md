# Spec 07 — Assembly sweep: hammock and quilt cases

Task: H4 sweep coverage for the new 3D checks
Depends: 01, 02, 03
Verify: src/generators/__tests__/assembly-sweep.test.ts
Requires: project/specs/reports/01.md project/specs/reports/02.md project/specs/reports/03.md

## Goal

`src/generators/__tests__/assembly-sweep.test.ts` assembles every generator's default 3D check with the
shared harness and bounds its stretch, seam residual and penetration. Add the hammock and the top quilt
(specs 01 and 02), and make sure the `.308 stacked` micro-rig case still holds now that spec 03 put a
second magazine in it.

## Read

- `src/generators/__tests__/assembly-sweep.test.ts` (all of it; the `CASES` array and the `Case` shape).
- `project/specs/reports/01.md`, `02.md`, `03.md` (their measured numbers and "Needs from others").
- `src/generators/hammock/assembly3d.ts`, `src/generators/quilt/assembly3d.ts` (exports `hammockAssembly`,
  `quiltAssembly`, both through each generator's `index.js`).

## Allowed files

- `src/generators/__tests__/assembly-sweep.test.ts`
- `project/specs/reports/07.md`

Must not change anything else.

## Steps

1. Add imports (`buildPattern as buildHammock, hammockAssembly` from `../hammock/index.js`;
   `buildPattern as buildQuilt, quiltAssembly` from `../quilt/index.js`; the two `makeDefault...Project` from
   `../../state/useHammockProject.js` and `../../state/useQuiltProject.js`) and two cases at the end of
   `CASES`, in the style of the bivy case:
   - `hammock (hung from two points)`: default inputs, `spacing: 40`.
   - `top quilt (draped over a sleeper block)`: default inputs, `spacing: 40`.
   Set `maxStretch` and `maxSeamMean` for each from the measured numbers in reports 01 and 02 and
   your own run of the sweep: at least 2x the measured p99 stretch, `maxSeamMean: 3`. A limit must stay
   tight enough to fail on a plainly broken result.
2. Run the sweep file. Both new cases must pass, with the per-case table printed by the last test recorded
   in your report.
3. The existing case `micro rig (.308 stacked)` has `maxStretch: 0.36`. If it still passes, leave it
   alone. Only if it fails because of spec 03's second magazine (check `reports/03.md` and print the measured
   number) you may re-baseline that one threshold: set it to at least 1.5x the new measured value and write in
   a code comment `// raised from 0.36: the second magazine (spec 03) holds the front pouch out`, and explain in
   the report with the before and after numbers. Every other threshold in the file stays as is.
4. If either new case cannot meet a sensible limit, do not loosen it to pass: leave the case out, mark the
   Result `partial` and say which and why.

## Tests

Existing tests in the file are the tests; each new case contributes the file's two generic tests
(`fold models tile without orphans; the cloth closes ...` and `the viewer places every scene piece ...`).

1. `test_01_hammock_case_present`: the sweep output contains the hammock case with both generic tests passing.
2. `test_02_quilt_case_present`: same for the quilt.
3. `test_03_micro_rig_308_case_passes`: the existing `.308 stacked` case passes (re-baselined only as step 3 allows).
(These are checks on the run, not new `it` blocks; the file keeps its generic shape. Name the cases so a grep for
`hammock` and `quilt` in the file finds them.)

## Acceptance

- The sweep file passes; `tsc --noEmit` clean.
- Report quotes the printed sweep table lines for the hammock, the quilt and the .308 stacked rig.
- Report "Roadmap text": the sweep now covers the hammock and quilt 3D checks.
