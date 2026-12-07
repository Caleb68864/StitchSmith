# Spec 99 — Fold the reports into the roadmap and the decisions log

Task: keep the project's own roadmap current (owner's standing rule)
After: all
Requires: project/specs/reports/99.md

## Goal

You run last and alone. Update the project's planning documents so they match what this queue actually did, using
ONLY facts in `project/specs/reports/*.md` and the repository, verified. You are an auditor first: a report that
says `complete` is a claim, not proof. Here (and only here) you do run the complete suite, once.

## Read

- `project/specs/README.md` (queue, "Not queued" reasons, conventions, baseline numbers).
- Every `project/specs/reports/NN.md`, every `project/specs/state/NN.done|NN.failed|NN.partial` and
  `project/specs/logs/runner.log`. A spec without `NN.done` is NOT complete whatever its report says.
- `docs/plans/2026-09-11-pattern-roadmap.md` (headings via `grep -n '^## \|^### '`) and the tail of
  `docs/decisions.md` (format: `## 2026-MM-DD — Title` then bullets; keep that format).
- `git status` and `git diff --stat` to see what really changed.

## Allowed files

- `docs/plans/2026-09-11-pattern-roadmap.md`
- `docs/decisions.md`
- `project/specs/reports/99.md`

Do not edit code, tests, `CLAUDE.md` or anything under `archive/`. Do not run git commands that write.

## Steps

1. **Ground truth.** For each spec 01-09 record runner state (done / failed / partial / never ran), the report's
   Result line and whether its Requires files exist (`ls`). Where they disagree, reality wins. Then run
   `node_modules/.bin/vitest run --reporter=dot --cache=false` once (about 7 minutes; the baseline before this queue
   is in the README) and `node_modules/.bin/tsc --noEmit`; record the exact summary lines. Count the numbered tests
   per spec: `grep -c "test_[0-9][0-9]_" <test file>` against the spec's list; note any shortfall.
2. **Verify the feature claims against the code, not the reports.**
   - Grain: read `src/lib/marker/rotations.ts` and confirm a piece with a grain angle only ever gets `[base]` or
     `[base, base + 180]`; confirm nothing else in `src/lib/marker/` or `src/lib/kit/` widens the rotation list.
   - Density: `grep -rn "gsm\|GPerM\|gPerM" src/lib/kit src/components/kit` and confirm no numeric default density
     exists anywhere (no literal density constant, no pre-filled input).
   - The row-wrap exporter: `git diff --stat -- src/lib/pattern-engine` must be empty.
3. **Roadmap.** Add one new section `## Fabric marker planner and kit builder (2026-12-07)` immediately before
   `## Vault items deliberately not encoded`, only for specs that are truly done (state file present AND files
   present AND tests in your run pass). Content: what the planner does (rotation rules, the nesting heuristic and
   the properties its tests assert, bounding-box packing, SVG marker, buy lengths, strips), what the kit builder does
   (kit file, nine supported generators, merged shopping list, weight from entered densities only, `#/kit`), the
   measured numbers the reports give (for example the per-material lengths at 54, 58 and 60 inches and the property
   test utilisation), and the open items: true-outline nesting, a marker button on each generator page, kit support
   for the remaining generators, hardware weight, PDF marker. Mark anything not truly done as open, not done.
   Also add one line to the "Where the code stands" list if that section lists features (look at its format first;
   skip if it does not fit). Do not delete history.
4. **Decisions log.** Append `## 2026-12-07 — Luna queue: fabric marker planner and kit builder` with bullets, each
   ending "Decided by agent 2026-12-07 (owner may revisit)":
   - Grain-critical pieces are never rotated off grain; 180 degrees only when there is no nap flag; a nap piece is
     never turned. (Owner-approved feature; the rotation policy is the agent's decision.)
   - There are no default material densities: kit weight uses only gsm and g/m the user enters; a missing density
     is reported, never defaulted; hardware is excluded from the weight.
   - Nap is supplied by material id or piece id through the planner's options (and by material id in the kit file)
     because `Piece` has no nap flag; no shared type was changed.
   - Pieces are packed as seam-allowance-inclusive bounding boxes; utilisation is by bounding box.
   - Mirror pairs count twice and fold pieces double their width in the marker (the existing cut list ignores both).
   - Buy length rounds up to a whole 1/8 yard; exact metres and yards are shown too.
   - Width presets 54, 58, 60 inches plus custom.
   - A single pattern is planned as a kit of one; no marker button was added to generator pages.
   - Kit support covers nine generators; the others refuse with a message.
   - Plus every `## Decisions` item in a report that changes behaviour.
5. **Honesty section** in your report: for each spec not `done`, say so and leave its roadmap line open. List every
   "Needs from others" and "Not verified" item. State plainly: nesting is a heuristic judged by tests of no overlap,
   inside the width, grain respected and a utilisation readout, not by optimality; nothing was cut on fabric; the SVG
   was not printed; no browser, no Playwright.
6. Do not touch anything the owner decides (placeholder numbers, presets, hammock safety policy, "Blocked on you"
   items). If a report suggests changing one, list it under "Needs from the owner" and change nothing.

## Acceptance

- Roadmap and decisions edited only as above and only for verified-done specs; `git diff --stat` shows only the three
  allowed files plus the queue's own source changes.
- Report (`## Result` complete only if every step is done): ground-truth table, test summary lines, every edit made
  (file and heading), items left open and why, "Needs from the owner".
- Note in the report that `docs/decisions.md` and `CLAUDE.md` in the main checkout have uncommitted edits by someone
  else, so merging this branch may need a manual merge of `docs/decisions.md`.
