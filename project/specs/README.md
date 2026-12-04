# StitchSmith Luna queue, 2026-12-04

Written 2026-12-04 for unattended Luna runs. Repository: this worktree
(`/home/caleb/Projects/StitchSmith-luna`, branch `luna/2026-12-04`, cut from `main` at
`3b4d0b5`). Runner: `python3 /home/caleb/Projects/codex-luna/run_specs.py --repo
/home/caleb/Projects/StitchSmith-luna` (add `--jobs 5`; `--dry-run` shows the waves).

Baseline before any spec: `node_modules/.bin/vitest run --reporter=dot --cache=false` =
177 files, 3355 tests, all passing, about 6.5 minutes. `node_modules/.bin/tsc --noEmit` clean.

## Queue

| Spec | Task | Depends | Outcome |
|---|---|---|---|
| `01-hammock-3d` | Roadmap 10b follow-up | none | Hung-hammock 3D check: body seamed at both gathered ends to two hang points, sagging under light gravity; Hammock page gets a live 3D tab |
| `02-quilt-3d` | Roadmap 10c follow-up | none | Top-quilt 3D check: shell and liner perimeter-seamed, draped over a sleeper block; Quilt page gets a live 3D tab |
| `03-micro-rig-second-mag` | Roadmap item 4 "Left" | none | Second magazine in the micro rig's two-deep stacked 3D view |
| `04-micro-rig-layer-budget` | Roadmap engine list, layer budget | none | Micro rig (mag cells) declares its seam stacks and shows the layer budget |
| `05-organizer-hem-primitive` | Roadmap engine list, Hem primitive | none | Organizer hems resolved and drawn through the Hem primitive, output unchanged |
| `06-pleated-card-hem-primitive` | Roadmap engine list, Hem primitive | none | Pleated card hems resolved and drawn through the Hem primitive, output unchanged |
| `07-sweep-hammock-quilt` | Assembly sweep | 01, 02, 03 | Hammock and quilt cases in the shared assembly sweep; re-check the .308 case after spec 03 |
| `99-roadmap-and-decisions` | Project's own roadmap | all (After: all) | Folds `reports/*.md` into the roadmap and `docs/decisions.md` |

Expected waves: 01-06 together, then 07, then 99. Suggested `--jobs 5`.

## Not queued, and why

- **3D for the bivy and the gaiters**: already built (2026-11-22). Proof:
  `src/generators/bivy/assembly3d.ts` and `src/generators/gaiter/assembly3d.ts` exist, are
  exported from each `index.ts`, are used by `BivyPage.tsx` and the gaiter page, and have
  `__tests__/assembly3d.test.ts` plus cases in `src/generators/__tests__/assembly-sweep.test.ts`
  (`bivy (tub round a sleeper)`, `gaiters (hook-and-loop, on a leg)`). The roadmap headings for
  10d and 10e still say "no 3D" but their bodies say DONE 2026-11-22; spec 99 fixes the headings.
- **Layer counts for other generators**: only the micro rig reuses the sourced pleated-card
  construction (spec 04). Every other generator's per-seam layer counts would be invented.
- **Boxed rifle pouch (`boxed_gusset`)**: the two vault notes it cites
  (`rigs/lbv-rallyman-pouch.md`, `bags/zip-pouch-boxed-corners.md`) are not readable anywhere
  on this machine, and the roadmap states only four numbers (box mark 2", fold 1", 6" liner
  loop field, lid travel 3-4"). Box width and height for 2 or 3 magazines, the gusset depth,
  the lid size and the strap-channel size are unsourced, so building it would mean inventing
  numbers.
- Anything under "Blocked on you" in `OWNER-REVIEW.md` section 10 and every placeholder number.

## File ownership

One owner per file. "Reads" means import or read only.

| Files | Owner |
|---|---|
| `src/generators/hammock/assembly3d.ts`, `src/generators/hammock/index.ts`, `src/generators/hammock/__tests__/assembly3d.test.ts`, `src/components/hammock/HammockPage.tsx` | 01 |
| `src/generators/quilt/assembly3d.ts`, `src/generators/quilt/index.ts`, `src/generators/quilt/__tests__/assembly3d.test.ts`, `src/components/quilt/QuiltPage.tsx` | 02 |
| `src/generators/micro-rig/assembly3d.ts`, `src/components/micro-rig/MicroRigPage.tsx`, `src/generators/micro-rig/__tests__/secondMagazine.test.ts` | 03 |
| `src/generators/micro-rig/buildPattern.ts`, `src/generators/micro-rig/index.ts`, `src/generators/micro-rig/__tests__/layerBudget.test.ts` | 04 |
| `src/generators/organizer/buildPattern.ts`, `src/generators/organizer/inputs.ts`, `src/generators/organizer/__tests__/hemGolden.test.ts`, `src/generators/organizer/__tests__/__snapshots__/hemGolden.test.ts.snap` | 05 |
| `src/lib/pouch-engine/construction/pleatedCard.ts`, `src/lib/pouch-engine/__tests__/pleatedCardHemGolden.test.ts`, `src/lib/pouch-engine/__tests__/__snapshots__/pleatedCardHemGolden.test.ts.snap` | 06 |
| `src/generators/__tests__/assembly-sweep.test.ts` | 07 (adds cases; may re-baseline one existing case, see the spec) |
| `docs/plans/2026-09-11-pattern-roadmap.md`, `docs/decisions.md`, `project/specs/reports/99.md` | 99 |
| `project/specs/reports/NN.md` | spec NN |

Nobody edits: `src/lib/pattern-engine/primitives/hem.ts` (read by 05, 06), `src/lib/pattern-engine/seams/stack.ts`
(read by 04), `src/lib/cloth-engine/`, `src/lib/fold-engine/`, `src/components/shared/`, `e2e/`,
the existing tests of any generator, `CLAUDE.md`, `package.json`.

## Shared binding names

These are the only names more than one spec relies on.

- `hammockAssembly(pieces: Piece[], r: ResolvedInputs): HammockAssembly | null` and
  `quiltAssembly(pieces: Piece[], r: ResolvedInputs): QuiltAssembly | null`, exported from the
  generator's `index.ts` (like `bivyAssembly`). Both return
  `{ pieces, placements, seams, pins, solids, gravity, report: string[] }`.
  Spec 07 imports them.
- `MicroRigAssembly.solids?: Solid[]` (spec 03 adds it; the existing sweep and
  `patterns.test.ts` already pass `asm.solids ?? []` or ignore it).
- `microRigStacks(r: ResolvedInputs): SeamStack[]` and the warning id `layer-budget`, exported by
  spec 04 from `src/generators/micro-rig/index.ts`.
- Hem primitive (read-only, `src/lib/pattern-engine/primitives/hem.ts`): `resolveHem({ depth, fold?,
  productionMode?, productionMinimum? })` returns `{ ok, value: Hem } | { ok: false, error }`;
  `hemmedCut(finished, ...hems)`; `hemLines({ hem, finished: Point[], outward, idPrefix, eid, name? })`
  returns `{ raw, paths }` where `paths` are `fold` and `notch` role paths with ids
  `${idPrefix}-hem-fold-N` and `${idPrefix}-hem-mark`.
- Seam-stack model (read-only, `src/lib/pattern-engine/seams/stack.ts`): `SeamStack`, `StackLayer`,
  `layerBudget`, `layerBudgetMessage`, `FORWARD_ONLY_LAYERS` (8), `stackTotal`.
- Test commands: see `_PREAMBLE.md`. Runner `test_command` is
  `node_modules/.bin/vitest run --reporter=dot --cache=false`; the runner appends each spec's
  `Verify:` paths.

## Facts confirmed while writing the queue

- Hammock throwaway run (deleted): body at `rx: -90`, two 60 mm squares as hang points
  (flat, pinned), the body's two end edges seamed to them, spacing 25, 800 iterations, 30 s:
  mean seam residual 0.65 mm, p99 stretch 4 %, the body hung 230 mm below the hang points.
- Quilt throwaway run (deleted): shell and liner (`rx: -90`) 20 mm apart over a box solid,
  four perimeter seams on the cut-outline corners with `gap` = half the loft, spacing 40,
  600 iterations, 13 s: mean seam residual 0.01 mm, p99 stretch 1 %, no penetration.
  (That run did not align the box with the pieces; spec 02 states the alignment.)
- Vitest `--cache=false` leaves `node_modules/.vite` untouched (checked by timestamp).
- The tests import this worktree's sources (vitest reports `RUN v2.1.9
  /home/caleb/Projects/StitchSmith-luna`).
- `node_modules` is a real directory of per-package symlinks into the main checkout, with
  writable `.vite`, `.vite-temp`, `.tmp` (Codex's sandbox cannot write through one outside
  symlink). Verified under `bwrap --ro-bind / / --bind <worktree> <worktree> --tmpfs /tmp
  --unshare-net`: vitest and `tsc --noEmit` both run. It is git-ignored; never commit it.

## Not verified by this queue

No browser, no WebGL, no Playwright (`e2e/3d-assembly.spec.ts` is not touched and not run).
Every 3D result is a cloth-simulation result in node. No physical sewing was done.
