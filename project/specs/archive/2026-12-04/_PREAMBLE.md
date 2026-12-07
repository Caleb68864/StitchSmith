# Standing rules for every Luna spec run

You are implementing exactly one spec (below the divider) in the StitchSmith repository
at `/home/caleb/Projects/StitchSmith-luna` (a git worktree on branch `luna/2026-12-04`).
StitchSmith is a TypeScript / React / Vite sewing-pattern generator (vitest for tests).
You run unattended: nobody can answer questions. When something is ambiguous, choose the
smaller, safer reading, write the choice down in your report, and continue. Do not stop to ask.

## Read first (briefly)

1. `CLAUDE.md` (binding project rules: seam allowance conventions A and B, vault-derived
   rules, "no unsourced numbers without a `mock-derived` flag").
2. `project/specs/README.md`: the queue overview, the file-ownership table and the
   shared binding names. It is binding.
3. The files listed under "Read" in your spec. Read existing code before editing it.

## Hard limits

- **Other Luna agents are working in this same directory right now**, each on a spec that
  owns different files. Edit and create only the paths listed under "Allowed files" in your
  spec, plus your own report file. Never edit, format, move or "fix" any other file, even if
  it looks wrong or half-written: it is probably mid-edit by its owner. If another file must
  change for your spec to work, do not change it; describe the needed change in your report
  under "Needs from others".
- **No git commands that write** (no add, commit, stash, checkout, reset, branch, worktree).
  `git status`, `git diff` and `git log` are fine. Never touch `/home/caleb/Projects/StitchSmith`
  (the main checkout): it holds someone else's uncommitted work.
- Do not edit `docs/plans/2026-09-11-pattern-roadmap.md`, `docs/decisions.md`, `CLAUDE.md`,
  `README.md`, `package.json`, `package-lock.json`, `vite.config.ts` or `tsconfig.json`
  unless your spec lists them. The last spec (`99-roadmap-and-decisions`) folds every
  report into the roadmap and the decisions log.
- Never edit anything under `src/lib/pattern-engine/primitives/`, `src/lib/cloth-engine/`,
  `src/lib/fold-engine/`, `src/components/shared/` or `e2e/` unless your spec lists it.
  They are shared engine code used by every generator.
- **`node_modules` is a real directory whose entries are symlinks** to the main checkout's installed packages (plus writable `.vite`, `.vite-temp`, `.tmp`). Do not replace or delete it. Never run
  `npm install`, `npm ci`, `npx` (it may try the network), or anything that writes inside
  `node_modules`. No network access, no new dependencies.
- Do not change any placeholder number, default, `PLACEHOLDERS` entry or `mock-derived`
  wording of any generator. Do not change anything listed as an owner decision. If your
  spec needs a new constant that has no source, make it a named, exported constant with a
  `[mock-derived]` doc comment saying it has no vault source, and list it in your report.
- Do not weaken, skip, `.only`, xfail, or delete an existing test to make the suite pass.
  Never raise a numeric threshold in an existing test. If an existing test fails because of
  your change, fix your change. Never run vitest with `-u` / `--update`.
- Do not start work that belongs to another spec, even if it looks easy.
- Evidence labels: a cloth-simulation test is simulated evidence, not a physical or visual
  check. No browser or WebGL was run. Say so wherever you record results.

## Code style

Match the neighbouring files: TypeScript strict, ES modules with `.js` import suffixes
(`import { x } from './y.js'`), two-space indent, single quotes, no new dependencies,
no `any` (use `unknown` or the existing types; the bivy and gaiter files show how the
branded `EdgeId` cast is done). Keep functions small; no speculative abstractions. All
lengths inside generators are millimetres.

## Running tests (every command below was run and works)

Always run vitest through the local binary, with the cache off (the cache would write
into the shared `node_modules`, which your sandbox cannot do), from the repo root:

```
node_modules/.bin/vitest run --reporter=dot --cache=false <path> [<path> ...]
node_modules/.bin/tsc --noEmit
```

- Paths are filters (substring match on the file path). A directory path runs every test
  under it. Single test file: about 10-15 s. The complete suite (no paths): about 6.5
  minutes, 177 files, 3355 tests at the start of this queue. Take your own complete-suite
  baseline only if your spec says to; otherwise run your focused paths while developing and
  the complete suite once at the end.
- `node_modules/.bin/tsc --noEmit` takes about 16 s and printed nothing (clean) at the start.
  It must still print nothing when you finish. Run it before you finish.
- Test files that touch the cloth engine, the fold engine or a generator's `assembly3d`
  begin with `// @vitest-environment node` (the default is jsdom, which is slower and has no
  need here). Component tests (`.tsx`) use the default jsdom environment.
- Cloth tests are slow (10-60 s each). A synchronous test is not interrupted by vitest's
  timeout, but give every cloth test an explicit timeout anyway:
  `it('...', () => { ... }, 120_000)`.
- `// @vitest-environment node` must be the first line of the file.
- Quote globs in the shell (zsh fails on an unmatched glob): `grep -rn --include='*.ts' "x" src`.
- A failure inside a file owned by another running spec (an import error, a half-written
  test) is **not** yours: wait a minute, re-run once, and if it persists record the exact
  failing test ids in your report under "Needs from others" and finish.

## Cloth-engine recipes (verified by running throwaway tests; read `src/generators/bivy/assembly3d.ts`,
`src/generators/gaiter/assembly3d.ts` and `src/lib/cloth-engine/__tests__/harness.ts` first)

- A generator's 3D check is `src/generators/<name>/assembly3d.ts` exporting
  `<name>Assembly(pieces, resolved)` that returns `{ pieces, placements, seams, pins, solids,
  gravity, report }` or `null` when it cannot assemble. The page passes those to
  `<FoldPreview3D pattern placements pins seams solids gravity initialSimulate height={560} />`
  inside `PreviewTabs` (see `src/components/bivy/BivyPage.tsx`).
- Test it with the shared harness, as `src/generators/gaiter/__tests__/assembly3d.test.ts`
  does: `assemble(pieces, placements, seams, null, spacing, pins, gravity, solids)` returns
  `{ world, bounds }`; then `relax(world, iterations)`; read `seamResidual(world).mean`,
  `stretchReport(world, 0.99).value` (99th-percentile edge elongation), `maxPenetration(world)`
  and `bounds(pieceId)` which gives `{ lo: [x,y,z], hi: [x,y,z] }`. Also call
  `expectViewerMatchesHarness(asm.pieces, asm.placements)` from
  `src/components/shared/__tests__/viewerAgreement.js`.
- Placement `rx: -90` stands a flat piece up so that flat x is world x and flat y is world +z;
  world y is up. `dx`, `dz` add to x and z. `dy` is subtracted from the world height:
  `dy: -h` lifts the piece `h` mm above y = 0 (bivy and tarp rely on it; confirmed by a
  throwaway run). `keep: true` shows a piece even if it has no fold lines.
- A seam joins a straight line on one piece to a straight line on another, in each piece's
  FLAT coordinates: `{ label, a: { pieceId, from: {x,y}, to: {x,y} }, b: {...}, gap? }`.
  Lines of different lengths are allowed: the longer side gathers (verified: a 1.5 m edge
  seamed to a 60 mm edge closed to 0.65 mm mean residual, stretch 4 %). `gap` is the rest
  distance between the two cloths (default: the fabric thickness).
- A pin holds cloth in place: `{ pieceId, rect: { x0, y0, x1, y1 } }` in flat coordinates. A
  rectangle must cover more than one mesh cell (the mesh spacing you pass to `assemble`) or it
  holds nothing.
- Solids are colliders: `{ kind: 'box', center: [x,y,z], half: [hx,hy,hz] }` (also
  `capsule`). Gravity is tiny by design: `[0, -0.01, 0]` for the checks in this repo.
- A 3D-only helper piece (a small square standing in for a hang point, a cut-out cross for a
  tub) is an ordinary `Piece` built inside `assembly3d.ts`, never added to the generator's
  `buildPattern` output (the exports, cut lists and BOM must not change). Copy the `seg`
  helper and the `makeEdgeIdGen(...) as unknown as () => string` cast from
  `src/generators/bivy/assembly3d.ts`. A piece needs `id, name, mirror, quantity,
  materialId, paths, seamAllowances, annotations`.
- Speed: spacing 25 mm with 800 iterations on a 3.5 m x 1.5 m piece took 30 s; spacing
  40 mm and about 400-500 iterations is a good start. Choose the coarsest mesh that still
  meets your thresholds, and say which in the report.
- Thresholds: measure first, then assert with a margin of at least 2x on the number you
  measured (for example measured mean seam residual 0.6 mm: assert `< 3`, as the sweep does).
  A threshold must still fail for a plainly broken result (for example seams left open by
  100 mm). Record the measured numbers in your report.

## When the spec does not say

- A missing or malformed value that becomes a geometry input is an error (return `null` from
  an assembly; return the existing error from a validator). A missing value that is only
  displayed gets a harmless default.
- When two instructions conflict, "Allowed files" and the hard limits win; do the nearest
  allowed thing and say so in the report.
- When the spec names a signature in `project/specs/README.md` and describes it slightly
  differently, the README signature wins.
- Facts in a spec (file names, function names, line numbers) are starting points written
  from a quick read. If one is not where the spec says, search (`grep -rn`) and record the
  real location in your report.
- A numbered test is a requirement. Never drop one. Name each test `test_NN_<short_name>`
  inside its title, for example `it('test_03_seams_close: ...', ...)`, where NN is the number
  in your spec, so a script can count coverage. If one truly cannot be written as described,
  write the closest meaningful version and explain in the report.
- Reports contain errors and so do specs. Confirm a claim against the files before relying
  on it.

## Closing steps (every spec)

1. Focused tests pass; `node_modules/.bin/tsc --noEmit` prints nothing; the complete suite
   run once at the end (record the exact summary lines). A failing test in a file you do not
   own is reported, not fixed.
2. Write your report to `project/specs/reports/NN.md` (NN = your spec number; create the file,
   nobody else writes it) with these headings:
   - `## Result` : `complete` only if every "Acceptance" line is true, else `partial` and
     exactly what is missing.
   - `## Files` : every file created or changed.
   - `## Tests` : the exact commands and their final summary lines, plus the measured numbers
     the spec asks for.
   - `## Decisions` : ambiguities you resolved and how; every new `[mock-derived]` constant.
   - `## Roadmap text` : two or three sentences, written as roadmap prose, that the final
     spec can paste into `docs/plans/2026-09-11-pattern-roadmap.md` (what is now done, what
     stays open).
   - `## Needs from others` : changes required in files you do not own, or "none".
   - `## Not verified` : what stays simulated or unchecked (no browser, no WebGL, no physical
     sewing).
3. Final message: the same content in brief. Be literal. "Not done" is an acceptable and
   required answer when true.

An independent runner re-runs your spec's `Verify:` paths after you exit and the complete
suite once the queue is quiet. Your work is accepted only if they pass.
