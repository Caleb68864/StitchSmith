# Spec 99 — Fold the reports into the roadmap and the decisions log

Task: keep the project's own roadmap current (owner's standing rule)
After: all
Requires: project/specs/reports/99.md

## Goal

You run last and alone. Update the project's own planning documents so they match what this queue actually
did, using ONLY facts in `project/specs/reports/*.md` and the repository, verified. You are an auditor first:
a report that says `complete` is a claim, not proof.

## Read

- `project/specs/README.md` (queue and the "Not queued" reasons).
- Every `project/specs/reports/NN.md` and every `project/specs/state/NN.done|NN.failed|NN.partial` and
  `project/specs/logs/runner.log` (the runner's verdict; a spec without `NN.done` is NOT complete whatever its
  report says).
- `docs/plans/2026-09-11-pattern-roadmap.md` (sections to touch are listed below) and the tail of
  `docs/decisions.md` (format: `## 2026-MM-DD — Title` then bullets; keep that format).
- `git status` and `git diff --stat` to see what really changed.

## Allowed files

- `docs/plans/2026-09-11-pattern-roadmap.md`
- `docs/decisions.md`
- `project/specs/reports/99.md`

Do not edit code, tests, or `CLAUDE.md`, and do not edit `OWNER-REVIEW.md` (outside this repo). Do not run
git commands that write.

## Steps

1. **Ground truth.** For each spec 01-07 record: runner state (done / failed / partial / never ran), the
   report's Result line, and whether its Requires files exist (`ls`). Where they disagree, reality wins. Run
   `node_modules/.bin/vitest run --reporter=dot --cache=false` once (about 6.5 min) and
   `node_modules/.bin/tsc --noEmit`; record the exact summary lines; the baseline was 177 files / 3355 tests.
2. **Roadmap edits**, each only for a spec that is truly done (state file present AND files present AND tests
   in your run pass). Style: strike old open items with `~~...~~` and add `(DONE 2026-12-04: ...)` using the
   spec's "Roadmap text" paragraph, checked against the code; mark open items that stay open as open. Do not
   delete history.
   - Section 10b (hammock): replace the "No 3D tab (recorded)" paragraph and the heading's "no 3D" with the
     new fact (spec 01), keeping the original reasoning as history in one sentence.
   - Section 10c (quilt): same for "No 3D tab (recorded)" (spec 02).
   - Section 10d (bivy) heading says "no 3D" but its body says `3D: DONE 2026-11-22` and the file
     `src/generators/bivy/assembly3d.ts` exists: fix the heading text to match the body. Section 10e
     (gaiters) likewise (`src/generators/gaiter/assembly3d.ts`). Cite those files as the proof.
   - Item 4 (.308 stacked micro rig, ~line 173): "Left: a second magazine in the 3D view" becomes done (spec 03).
   - Engine list, "Layer budget per seam" (~line 874): add that the micro rig (mag cells) now declares its stacks
     (spec 04) and which generators still do not (stacked cells, and every other generator).
   - Engine list, "Hem primitive" (~line 843): replace "The organizer and the mag-pouch card still compute their
     hems inline; moving them onto the primitive is a follow-up" with the done fact (specs 05 and 06), per spec.
   - "Pouch styles beyond the mag pouch" item 1 (boxed rifle pouch): add one sentence that it was considered on
     2026-12-04 and not built because `rigs/lbv-rallyman-pouch.md` and `bags/zip-pouch-boxed-corners.md` are
     not readable here and only four numbers are in the roadmap (box mark 2", fold 1", 6" loop field,
     3-4" lid travel); box size for 2 or 3 mags, gusset depth, lid size and strap-channel size are unsourced.
   - 3D section (~line 705 on): one short paragraph "Status 2026-12-04" listing the new checks (hammock,
     quilt, second magazine) and the sweep (spec 07) with the measured numbers from the reports.
3. **Decisions log**: append one section `## 2026-12-04 — Luna queue: 3D checks, micro-rig layer budget, hem
   refactors` with bullets: what each done spec did in one or two sentences; every `[mock-derived]` constant a
   report listed (at least `SLEEPER_HEIGHT_MM` if spec 02 is done) marked "3D pose, not a pattern number;
   owner may revisit"; the zero-depth and mark-tick decisions from reports 05 and 06; every decision a report
   put under "Decisions" that changes behaviour. Mark agent decisions as "Decided by agent 2026-12-04 (owner may
   revisit)" like the neighbouring entries.
4. **Honesty section** in your report: for each spec not `done` or `partial`, say so and leave its roadmap line
   open. List every "Needs from others" and "Not verified" item from the reports. State plainly: no browser,
   no WebGL, no Playwright; all 3D results are simulated in node; the `e2e/3d-assembly.spec.ts` targets for
   the hammock and quilt were not added.
5. Do not touch anything the owner decides: hammock safety policy and the 83 percent ridgeline, placeholder
   numbers, magazine presets, mag-pouch 2b/4/10 and the other "Blocked on you" items. If a report suggests
   changing one, list it under "Needs from the owner" in your report and change nothing.

## Acceptance

- Roadmap and decisions edited only as above and only for verified-done specs; `git diff --stat` shows only the
  three allowed files plus the queue's own source changes.
- The roadmap's text and the code agree on every item you touched (grep the named files to confirm).
- Report (`## Result` complete only if all steps are done): ground-truth table, test summary lines, every edit
  made (file and heading), items left open and why, "Needs from the owner".
- Note in the report that `docs/decisions.md` and `CLAUDE.md` in the main checkout have uncommitted edits by
  someone else, so merging this branch may need a manual merge of `docs/decisions.md`.
