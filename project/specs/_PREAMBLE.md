# Standing rules for every Luna spec run

You are implementing exactly one spec (below the divider) in the StitchSmith repository
at `/home/caleb/Projects/StitchSmith-luna` (a git worktree on branch `luna/2026-12-07-features`).
StitchSmith is a TypeScript / React / Vite sewing-pattern generator (vitest for tests).
You run unattended: nobody can answer questions. When something is ambiguous, choose the
smaller, safer reading, write the choice down in your report, and continue. Do not stop to ask.

## Read first (briefly)

1. `CLAUDE.md` (binding project rules: seam allowance conventions A and B, "no unsourced numbers
   without a `mock-derived` flag").
2. `project/specs/README.md`: the queue overview, the file-ownership table and the shared binding
   names (function names, types, file paths). It is binding.
3. The files listed under "Read" in your spec. Read existing code before editing it.

## The runner runs the full suite, you do not need to

An independent runner re-runs your spec's `Verify:` paths after you exit and runs the complete
suite (about 3,400 tests, about 7 minutes) once the queue is quiet. **Do not run the complete
suite**: a previous run reported `partial` only because the full suite did not finish inside the
session. Run only your own focused `Verify:` paths plus `tsc --noEmit`. Your Result is `complete`
when every Acceptance line is true and those commands pass.

## Hard limits

- **Other Luna agents are working in this same directory right now**, each on a spec that owns
  different files. Edit and create only the paths listed under "Allowed files" in your spec, plus
  your own report file. Never edit, format, move or "fix" any other file, even if it looks wrong or
  half-written: it is probably mid-edit by its owner. If another file must change for your spec to
  work, do not change it; describe the needed change in your report under "Needs from others".
- **No git commands that write** (no add, commit, stash, checkout, reset, branch, worktree).
  `git status`, `git diff` and `git log` are fine. Never touch `/home/caleb/Projects/StitchSmith`
  (the main checkout): it holds someone else's uncommitted work.
- Do not edit `docs/plans/2026-09-11-pattern-roadmap.md`, `docs/decisions.md`, `CLAUDE.md`,
  `README.md`, `package.json`, `package-lock.json`, `vite.config.ts` or `tsconfig.json` unless your
  spec lists them. The last spec (`99-roadmap-and-decisions`) folds every report into the roadmap
  and the decisions log.
- Never edit anything under `src/lib/pattern-engine/`, `src/lib/cloth-engine/`,
  `src/lib/fold-engine/`, `src/components/shared/`, `src/generators/`, `src/state/`, `src/export/`,
  `src/utils/` or `e2e/`. They are shared code used by every generator. Import from them freely.
  The existing row-wrap exporter (`src/lib/pattern-engine/exports/svg.ts`) stays exactly as it is:
  the marker planner replaces nothing.
- **`node_modules` is a real directory whose entries are symlinks** to the main checkout's installed
  packages (plus writable `.vite`, `.vite-temp`, `.tmp`). Do not replace or delete it. Never run
  `npm install`, `npm ci`, `npx` (it may try the network), or anything that writes inside
  `node_modules`. No network access, no new dependencies.
- Do not change any placeholder number, default or `mock-derived` wording of any generator. Do not
  change anything listed as an owner decision. If your spec needs a constant that has no source,
  make it a named, exported constant with a `[mock-derived]` doc comment saying it has no source,
  and list it in your report. **Never invent a material density** (gsm, g/m, g per piece): the kit
  weight feature uses only numbers the user typed.
- Do not weaken, skip, `.only`, xfail, or delete an existing test to make the suite pass. Never raise
  a numeric threshold in an existing test. If an existing test fails because of your change, fix
  your change. Never run vitest with `-u` / `--update`.
- Do not start work that belongs to another spec, even if it looks easy.
- Evidence labels: nesting is a heuristic judged by the properties tested (no overlap, inside the
  width, grain respected, utilisation reported), not by optimality. Nothing here was cut on real
  fabric; no browser was run. Say so wherever you record results.

## Code style

Match the neighbouring files: TypeScript strict, ES modules with `.js` import suffixes
(`import { x } from './y.js'`), two-space indent, single quotes, no new dependencies, no `any` (use
`unknown` or the existing types). Keep functions small; no speculative abstractions. Lengths in
the marker and kit code are millimetres unless a name says otherwise (`Yd`, `M`, `In`).
Pure logic goes in `src/lib/...` with no React import; tests for it begin with
`// @vitest-environment node` as the first line. Component tests (`.tsx`) use the default jsdom.

## Running tests (every command below was run and works)

Run vitest through the local binary, cache off, from the repo root:

```
node_modules/.bin/vitest run --reporter=dot --cache=false <path> [<path> ...]
node_modules/.bin/tsc --noEmit
```

- Paths are filters (substring match on the file path). A directory path runs every test under it.
  A single small test file takes about 5-15 s. `tsc --noEmit` takes about 16 s and prints nothing
  when clean; it must still print nothing when you finish.
- Quote globs in the shell (zsh fails on an unmatched glob): `grep -rn --include='*.ts' "x" src`.
- A failure inside a file owned by another running spec (an import error, a half-written test) is
  **not** yours: wait a minute, re-run once, and if it persists record the exact failing test ids in
  your report under "Needs from others" and finish.

## Recipes (verified by reading the code; the first three were also run)

- **Building a test piece.** `makeRectOutline(id, w, h)` from
  `src/lib/pattern-engine/geometry/paths.js` returns a closed rectangle `Path` from (0,0) to (w,h).
  A minimal piece:
  `{ id, name: id, mirror: false, quantity: 1, materialId: 'cordura-500', paths: [makeRectOutline(id + '-o', w, h)], annotations: [] }`.
  Add `annotations: [{ kind: 'grain', angle: 90 }]` for a grain line (`angle` is degrees,
  anticlockwise on paper, 90 = up the piece, the default the SVG exporter uses).
  `Piece` and `PieceAnnotation` are in `src/lib/pattern-engine/graph/Piece.ts`.
- **Piece footprint.** `bboxFromPieceWithSa(piece, defaultSa)` from
  `src/lib/pattern-engine/geometry/saBbox.js` returns `{ minX, minY, maxX, maxY, width, height }`
  of every path including the seam-allowance outline. With no `seamAllowances` and `defaultSa` 0 it
  is the plain body box. This is what the existing cut list already uses for yardage.
- **Strip stock.** `isStripPiece(piece, bbox)` and `stripSummary(pattern)` in
  `src/lib/pattern-engine/exports/cutList.ts` group webbing, Velcro, binding, elastic, cord and
  any piece at least 6 times longer than wide by material and width, with `totalLengthMm`,
  per-length `cuts`, `trimAfterSew` and `shrinkageNote`. `stripSummary` takes a `Pattern`
  (`{ id, name, pieces }`). Reuse it; do not reimplement it.
- **A generator build.** Most generators export `buildPattern(inputs)` returning
  `{ ok: true, value: { pieces, hardware, ... } } | { ok: false, errors }` and
  `DEFAULT_<NAME>_INPUTS` from their `defaults.ts` (for example
  `src/generators/sling/index.ts` and `src/generators/micro-rig/index.ts`). Mag pouch differs:
  `buildPattern(inputs)` returns `{ pattern, bom, ... }` directly (see `src/generators/mag-pouch/types.ts`).
- **A saved project file** is the `Project` object each `src/state/use<Name>Project.ts` stores:
  `{ schemaVersion, generatorId, projectName, inputs, createdAt, updatedAt }`.
  `KNOWN_SCHEMA_VERSIONS` and `generatorTitle()` are exported from `src/export/projectEnvelopeIO.ts`.
- **Download helpers** `downloadTextFile(name, content, mime)` and `downloadBlob` live in
  `src/utils/download.ts`. Component tests mock them with
  `vi.mock('../../utils/download.js', () => ({ downloadTextFile: vi.fn(), downloadBlob: vi.fn() }))`
  (adjust the relative path), as `src/components/__tests__/export-matrix.test.tsx` does.
- **Reading a chosen file in the browser** is done with `FileReader` in this repo
  (`src/components/layout/AppHeader.tsx`, `src/components/shared/PatternPageShell.tsx`); copy that.

## When the spec does not say

- A missing or malformed value that becomes a geometry or quantity input is an error (return an
  `{ ok: false, error }` or throw nothing and report it in the result). A missing value that is only
  displayed gets a harmless default.
- When two instructions conflict, "Allowed files" and the hard limits win; do the nearest allowed
  thing and say so in the report.
- When the spec names a signature in `project/specs/README.md` and describes it slightly
  differently, the README signature wins.
- Facts in a spec (file names, function names) are starting points written from a quick read. If one
  is not where the spec says, search (`grep -rn`) and record the real location in your report.
- A numbered test is a requirement. Never drop one. Name each test `test_NN_<short_name>` inside its
  title, for example `it('test_03_seams_close: ...', ...)`, where NN is the number in your spec, so a
  script can count coverage. If one truly cannot be written as described, write the closest
  meaningful version and explain in the report.
- Set numeric thresholds only from measurement, with margin: run it, note the number, assert at
  least 2x looser than measured (or the exact value when the result is exact). A previous run failed
  by 0.2 mm on a tight guess. Exact-arithmetic results in this queue (placements, lengths) are
  asserted exactly; computed floats use `toBeCloseTo` with the digits the spec states.
- Reports contain errors and so do specs. Confirm a claim against the files before relying on it.

## Closing steps (every spec)

1. Your focused `Verify:` paths pass and `node_modules/.bin/tsc --noEmit` prints nothing. Do not run
   the complete suite. A failing test in a file you do not own is reported, not fixed.
2. Write your report to `project/specs/reports/NN.md` (NN = your spec number; create the file) with:
   - `## Result` : `complete` only if every "Acceptance" line is true, else `partial` and exactly
     what is missing.
   - `## Files` : every file created or changed.
   - `## Tests` : the exact commands and their final summary lines, plus any measured numbers the
     spec asks for.
   - `## Decisions` : ambiguities you resolved and how; every new `[mock-derived]` constant.
   - `## Roadmap text` : two or three sentences, written as roadmap prose, that the final spec can
     paste into `docs/plans/2026-09-11-pattern-roadmap.md`.
   - `## Needs from others` : changes required in files you do not own, or "none".
   - `## Not verified` : what stays unchecked (heuristic quality, no real fabric, no browser).
3. Final message: the same content in brief. Be literal. "Not done" is an acceptable and required
   answer when true.

Your work is accepted only if the runner's re-run of your `Verify:` paths passes.
