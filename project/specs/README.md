# StitchSmith Luna queue, 2026-12-07: fabric marker planner and kit builder

Written 2026-12-07 for unattended Luna runs. Repository: this worktree
(`/home/caleb/Projects/StitchSmith-luna`, branch `luna/2026-12-07-features`, cut from `origin/main` at
`4c86c52`). Runner: `python3 /home/caleb/Projects/codex-luna/run_specs.py --repo
/home/caleb/Projects/StitchSmith-luna` (add `--jobs 5`; `--dry-run` shows the waves). The previous queue
(2026-12-04) is archived under `archive/2026-12-04/`; the runner only reads `NN-*.md` at this level.

Baseline before any spec: `node_modules/.bin/vitest run --reporter=dot --cache=false` = 183 files, 3408 tests, all
passing, 279 s wall (4.6 min, up to about 7 min on a busy machine). `node_modules/.bin/tsc --noEmit` clean.

## Features (owner-approved)

1. **Fabric marker and yardage planner.** For a pattern or a whole kit, pack the cut pieces onto a given
   fabric width with rotation. Pieces with a grain line are never rotated off grain; 180 degrees only if
   the piece has no nap/direction flag. Output: a printable SVG marker plus the length to buy per material
   in metres and yards, including strip stock (webbing, binding) from the existing cut list. Width presets
   54", 58", 60" plus custom. The nesting is a heuristic judged by tests for: no overlaps, everything
   inside the width, grain respected, and an area-utilisation readout. It replaces nothing: the existing
   row-wrap exporter stays.
2. **Kit builder.** Group saved project JSONs into a kit: merged shopping list (webbing by width and
   length, hardware counts, Velcro), fabric area per material, and a packed weight computed only from
   densities the user enters (gsm and g/m), never invented defaults. Saved as one JSON file. Kit yardage
   reuses the planner.

Decided by the agent that wrote this queue (owner may revisit; spec 99 records both in `docs/decisions.md`):
never rotate grain-critical pieces; no default material densities.

## Queue

| Spec | Task | Depends | Outcome |
|---|---|---|---|
| `01-nest-core` | Feature 1 | none | Pure rectangle nesting (`nest`, `checkNest`, `footprint`) |
| `02-marker-plan` | Feature 1 | 01 | Rotation rules, piece expansion, per-material markers, strip stock, yardage units and presets |
| `03-marker-svg` | Feature 1 | 02 | Printable marker SVG and the buy report (text and CSV) |
| `04-kit-file` | Feature 2 | none | Kit JSON file, validation, generator adapters, `resolveKit` |
| `05-kit-shopping` | Feature 2 | 02, 04 | `kitSources`, merged shopping list and its CSV |
| `06-kit-weight` | Feature 2 | 05 | Packed weight from user-entered densities only |
| `07-kit-yardage` | Feature 2 | 02, 04, 05 | `planKit`: kit file to marker plan |
| `08-kit-page` | Feature 2 | 03, 06, 07 | Kit builder page component |
| `09-kit-route` | Feature 2 | 08 | `#/kit` route and landing link |
| `99-roadmap-and-decisions` | Roadmap | all (After: all) | Folds `reports/*.md` into the roadmap and `docs/decisions.md` |

Expected waves: 01 + 04, then 02, then 03 + 05, then 06 + 07, then 08, then 09, then 99.
Suggested `--jobs 4` (never more than two specs share a wave beyond that).

## Not queued, and why

- **True-outline nesting (polygon packing, arbitrary rotation search).** Pieces are packed as their
  seam-allowance-inclusive bounding boxes (rotated boxes for non-right-angle grain). Concave pieces
  waste area; the utilisation readout says so ("bounding-box utilisation"). Polygon nesting is open work.
- **Marker panel on every generator page.** The shared page shell is off limits to this queue; a single
  pattern is planned as a kit of one on the kit page. Wiring a button into each generator is open work.
- **Kit support for every generator.** Supported: the nine whose build result is cleanly
  `{ pieces, hardware }` (list below). Circle skirt, zip pouch, book cover, roll-top sack, tri-zip
  backpack, tool roll, tarp, hammock, quilt, bivy, gaiters, beanie and wind shirt are refused with a
  clear message; adding them is open work.
- **Hardware weight.** The owner specified gsm and g/m only. Hardware has no density, so it is listed as
  "excluded from the weight", never estimated.
- **PDF export of the marker.** SVG only (prints at 1:1 in mm).
- **Playwright / e2e.** `e2e/` untouched and not run.

## File ownership

One owner per file. "Reads" means import only.

| Files | Owner |
|---|---|
| `src/lib/marker/types.ts`, `src/lib/marker/nest.ts`, `src/lib/marker/__tests__/nest.test.ts` | 01 |
| `src/lib/marker/rotations.ts`, `src/lib/marker/yardage.ts`, `src/lib/marker/plan.ts`, `src/lib/marker/__tests__/plan.test.ts` | 02 |
| `src/lib/marker/svg.ts`, `src/lib/marker/report.ts`, `src/lib/marker/__tests__/svg.test.tsx` | 03 |
| `src/lib/kit/types.ts`, `src/lib/kit/file.ts`, `src/lib/kit/adapters.ts`, `src/lib/kit/resolve.ts`, `src/lib/kit/__tests__/kitFile.test.ts` | 04 |
| `src/lib/kit/sources.ts`, `src/lib/kit/shopping.ts`, `src/lib/kit/__tests__/shopping.test.ts` | 05 |
| `src/lib/kit/weight.ts`, `src/lib/kit/__tests__/weight.test.ts` | 06 |
| `src/lib/kit/yardage.ts`, `src/lib/kit/__tests__/kitYardage.test.ts` | 07 |
| `src/components/kit/KitPage.tsx`, `src/components/kit/__tests__/KitPage.test.tsx` | 08 |
| `src/app/App.tsx`, `src/app/__tests__/kitRoute.test.tsx` | 09 |
| `docs/plans/2026-09-11-pattern-roadmap.md`, `docs/decisions.md`, `project/specs/reports/99.md` | 99 |
| `project/specs/reports/NN.md` | spec NN |

Nobody edits: anything under `src/lib/pattern-engine/`, `src/generators/`, `src/state/`, `src/export/`,
`src/utils/`, `src/components/shared/`, `src/components/landing/`, `e2e/`, `CLAUDE.md`, `package.json`.
(`src/components/landing/` is unchanged on purpose: the landing link lives in `App.tsx`, spec 09.)

## Conventions fixed for the whole queue

- **Marker coordinates.** x runs across the fabric width (0 to `widthMm`), y runs along the fabric length
  (down the page, the grain direction). Units mm. Placements are top-left corners of the placed
  footprint box.
- **Rotation.** Degrees, anticlockwise on paper, the same convention as a grain annotation's `angle`
  (90 = up the piece). A grain annotation at `angle` a is on grain when `(a + rotationDeg) mod 180 == 90`.
  In SVG (y down) a rotation of r degrees is `rotate(-r)`.
- **Instances.** A piece is cut `quantity` times; a `mirror: true` piece that is not `cutOnFold` is cut as a
  pair, so it counts `2 * quantity` instances; a `cutOnFold` piece is drawn as half, so its footprint width
  doubles (one physical piece from doubled fabric, single-layer marker). A kit member with
  `quantity` q multiplies every count by q. (Decided by agent; the existing cut list ignores `mirror`.)
- **Footprint** is `bboxFromPieceWithSa(piece, defaultSeamAllowance ?? 0)` (width, height), the same box the
  existing cut list uses for area.
- **Strip stock** is any piece for which `isStripPiece` is true. Strips are not nested; they are summed by
  `stripSummary` (material and width), so webbing comes out by width and length.
- **Buy length** is the marker length rounded up to a whole 1/8 yard (`buyYards`); exact metres and
  yards are reported alongside. (Retail cutting convention, a display rule, decided by agent.)
- **Supported kit generators:** `micro-rig`, `sling`, `organizer`, `fanny-pack`, `clamshell-pack`,
  `plate-carrier`, `lbv`, `padded-strap`, `mag-pouch`.

## Shared binding names

The only names more than one spec relies on. Each is exported from the file named.

`src/lib/marker/types.ts` and `nest.ts` (spec 01):
```ts
export interface NestItem { key: string; wMm: number; hMm: number; rotationsDeg: number[] }
export interface NestPlacement { key: string; xMm: number; yMm: number; wMm: number; hMm: number; rotationDeg: number }
export interface NestResult {
  widthMm: number; gapMm: number; placements: NestPlacement[];
  unplaced: { key: string; reason: string }[]; lengthMm: number; utilisation: number;
}
export function footprint(wMm: number, hMm: number, rotationDeg: number): { wMm: number; hMm: number };
export function nest(items: NestItem[], widthMm: number, gapMm?: number): NestResult;
export function checkNest(result: NestResult, items: NestItem[]): string[]; // [] when sound
```
`rotationsDeg` lists the allowed rotations, first = preferred. `wMm`/`hMm` of an item are its size at
rotation 0; a placement's `wMm`/`hMm` are the rotated footprint.

`src/lib/marker/rotations.ts`, `yardage.ts`, `plan.ts` (spec 02):
```ts
export function grainAngleOf(piece: Piece): number | null;
export function allowedRotations(a: { grainAngleDeg: number | null; nap: boolean }): number[];
export const MM_PER_YARD = 914.4;
export const WIDTH_PRESETS: readonly { id: '54' | '58' | '60'; label: string; widthMm: number }[];
export function mmToMetres(mm: number): number; export function mmToYards(mm: number): number;
export function buyYards(lengthMm: number): number; // ceil to 1/8 yd; 0 for 0

export interface MarkerSource { sourceId: string; label: string; pieces: Piece[]; multiplier?: number }
export interface MarkerOptions {
  widthMm: number; widthByMaterial?: Record<string, number>; gapMm?: number;
  napMaterialIds?: string[]; napPieceIds?: string[]; defaultSeamAllowance?: number;
}
export interface MarkerItem extends NestItem {
  sourceId: string; sourceLabel: string; pieceId: string; pieceName: string; materialId: string;
  instance: number; nap: boolean; grainAngleDeg: number | null;
}
export interface MaterialMarker {
  materialId: string; widthMm: number; items: MarkerItem[]; nest: NestResult;
  lengthMm: number; lengthM: number; lengthYd: number; buyYd: number; utilisation: number;
}
export interface StripBuy {
  materialId: string; widthMm: number; totalLengthMm: number; lengthM: number; lengthYd: number; buyYd: number;
  cuts: StripCutEntry['cuts']; trimAfterSew: boolean; shrinkageNote: string | null;
}
export interface MarkerPlan { materials: MaterialMarker[]; strips: StripBuy[]; warnings: string[]; complete: boolean }
export type MarkerResult = { ok: true; plan: MarkerPlan } | { ok: false; error: string };
export function planMarker(sources: MarkerSource[], options: MarkerOptions): MarkerResult;
export function fabricAreas(sources: MarkerSource[], options?: Partial<MarkerOptions>): { materialId: string; areaMm2: number; pieceCount: number }[];
export function stripBuys(sources: MarkerSource[], options?: Partial<MarkerOptions>): StripBuy[];
export function nestItemsOf(marker: MaterialMarker): NestItem[];
```
`MarkerItem.key` is `${sourceId}/${pieceId}#${instance}` (instance counts from 1). `MaterialMarker.items`
and `nest.placements` share keys. `lengthMm` is `nest.lengthMm`; `utilisation` is `nest.utilisation`.
`complete` is false when any piece could not be placed. `StripCutEntry` is the type from
`src/lib/pattern-engine/exports/cutList.ts` (`cuts` is its `cuts` field type).

`src/lib/marker/svg.ts`, `report.ts` (spec 03):
```ts
export function markerToSvg(marker: MaterialMarker, options?: { title?: string }): string;
export function buyReportText(plan: MarkerPlan, title?: string): string;
export function buyReportCsv(plan: MarkerPlan): string;
```

`src/lib/kit/types.ts`, `file.ts`, `adapters.ts`, `resolve.ts` (spec 04):
```ts
export interface KitMember { id: string; label: string; quantity: number;
  project: { schemaVersion: number; generatorId: string; projectName?: string; inputs: Record<string, unknown> } }
export interface KitDensities { fabricGsm: Record<string, number>; stripGPerM: Record<string, number> }
export interface KitFile { schemaVersion: 1; kind: 'stitchsmith-kit'; name: string; createdAt: string; updatedAt: string;
  members: KitMember[]; densities: KitDensities; fabricWidthMm?: number; napMaterialIds?: string[] }
export function stripKey(materialId: string, widthMm: number): string; // `${materialId}|${Math.round(widthMm*10)/10}`
export const KIT_SCHEMA_VERSION = 1;
export function makeEmptyKit(name: string, now?: string): KitFile;
export function serializeKit(kit: KitFile): string;
export function parseKit(text: string): { ok: true; kit: KitFile } | { ok: false; error: string };
export function addMember(kit: KitFile, projectJsonText: string, now?: string): { ok: true; kit: KitFile } | { ok: false; error: string };
export function removeMember(kit: KitFile, memberId: string, now?: string): KitFile;
export function setMemberQuantity(kit: KitFile, memberId: string, quantity: number, now?: string): KitFile;
export const KIT_GENERATOR_IDS: readonly string[];
export interface KitHardwareItem { id: string; name: string; quantity: number; notes?: string }
export interface ResolvedMember { id: string; label: string; quantity: number; generatorId: string; pieces: Piece[]; hardware: KitHardwareItem[] }
export function resolveKit(kit: KitFile): { ok: true; members: ResolvedMember[] } | { ok: false; errors: string[] };
```

`src/lib/kit/sources.ts`, `shopping.ts` (spec 05):
```ts
export function kitSources(members: ResolvedMember[]): MarkerSource[]; // sourceId = member.id, multiplier = quantity
export interface KitShoppingStrip { kind: 'webbing' | 'velcro' | 'binding' | 'other'; materialId: string; widthMm: number;
  totalLengthMm: number; lengthM: number; lengthYd: number; cutCount: number; trimAfterSew: boolean; shrinkageNote: string | null }
export interface KitShoppingHardware { id: string; name: string; quantity: number; notes: string[]; fromMembers: string[] }
export interface KitShoppingFabric { materialId: string; areaMm2: number; areaM2: number; pieceCount: number }
export interface KitShoppingList { fabric: KitShoppingFabric[]; strips: KitShoppingStrip[]; hardware: KitShoppingHardware[] }
export function buildShoppingList(members: ResolvedMember[], options?: { defaultSeamAllowance?: number }): KitShoppingList;
export function shoppingListCsv(list: KitShoppingList): string;
```

`src/lib/kit/weight.ts` (spec 06):
```ts
export interface KitWeightLine { kind: 'fabric' | 'strip'; materialId: string; widthMm: number | null; densityKey: string; weightG: number | null }
export interface KitWeight { lines: KitWeightLine[]; totalG: number; complete: boolean; missing: string[];
  hardwareExcluded: { count: number; ids: string[] }; note: string }
export function computeKitWeight(list: KitShoppingList, densities: KitDensities): KitWeight;
```
Density keys: fabric = the material id; strip = `stripKey(materialId, widthMm)`.

`src/lib/kit/yardage.ts` (spec 07):
```ts
export type KitPlanResult = { ok: true; plan: MarkerPlan; members: ResolvedMember[] } | { ok: false; error: string };
export function planResolvedKit(members: ResolvedMember[], settings: { fabricWidthMm?: number; napMaterialIds?: string[] }, options?: Partial<MarkerOptions>): KitPlanResult;
export function planKit(kit: KitFile, options?: Partial<MarkerOptions>): KitPlanResult;
```

## Worked nesting example (binding; spec 01 and spec 02 tests assert it exactly)

Algorithm (spec 01 states it in full): MaxRects free-rectangle packing on a strip of fixed width and
unbounded length, items sorted by footprint area (rotation 0) descending, ties by longer side then key; each
item takes the candidate (free rectangle, allowed rotation) with the smallest bottom edge `y + h`, then
smallest `y`, then smallest `x`, then earliest rotation in the item's list.

Width 1000 mm, gap 0, three pieces with no grain and no nap (so rotations `[0, 90, 180, 270]`):
P1 600 x 400, P2 400 x 400, P3 1000 x 200. Sorted: P1 (240000), P3 (200000), P2 (160000).

| Key | rotationDeg | xMm | yMm | wMm | hMm |
|---|---|---|---|---|---|
| P1 | 0 | 0 | 0 | 600 | 400 |
| P3 | 0 | 0 | 400 | 1000 | 200 |
| P2 | 0 | 600 | 0 | 400 | 400 |

Result: `lengthMm` 600, `utilisation` 1 (600000 / 600000). As a plan: 0.6 m, 0.6562 yd, buy 0.75 yd.

Grain variant: the same pieces, but P1 has a grain annotation at `angle: 0`. Its base rotation is
`90 - 0 = 90`, allowed `[90, 270]`, so its footprint is 400 x 600:

| Key | rotationDeg | xMm | yMm | wMm | hMm |
|---|---|---|---|---|---|
| P1 | 90 | 0 | 0 | 400 | 600 |
| P3 | 0 | 0 | 600 | 1000 | 200 |
| P2 | 0 | 400 | 0 | 400 | 400 |

Result: `lengthMm` 800, `utilisation` 0.75 (600000 / 800000). (Both tables were worked by hand from the
stated algorithm; if an agent's correct implementation of the stated algorithm disagrees, the agent
reports the discrepancy and the spec's algorithm text wins.)

## Facts confirmed while writing the queue

- `Piece` (`src/lib/pattern-engine/graph/Piece.ts`) has `annotations[]` with `kind: 'grain'` and `angle`
  (degrees, default 90 = up the piece in the SVG exporter), `mirror`, `quantity`, `cutOnFold`,
  `materialId`. There is **no nap flag** on `Piece`; nap is supplied through `MarkerOptions`
  (`napMaterialIds`, `napPieceIds`) so no shared file changes.
- The existing cut list (`exportCutList`) counts area as bounding box times `quantity` and ignores `mirror`
  and `cutOnFold`; `stripSummary` already groups strips by material and width with drawer lengths and
  shrinkage notes. The marker planner counts mirror pairs and fold doubling itself (above).
- Of 37 `kind: 'grain'` uses in the generators, grain angles are 0 or 90.
- `buildPattern({})` was run for four generators: micro-rig, sling and padded-strap return `ok: true` with
  defaults; **mag-pouch throws a TypeError** (`Cannot read properties of undefined (reading 'mode')`), so
  adapters must catch exceptions.
- `makeDefault<Name>Project()` exists in `src/state/use<Name>Project.ts` for sling, micro-rig, padded-strap
  and mag-pouch (and the others); tests use them to make real project JSON.
- `App.tsx` routes by URL hash: `routeFromHash` accepts only slugs found in `PATTERNS`; the generic header
  renders `GeneratorSwitcher current={view}` typed as `PatternEntry['route']`, so a `kit` view needs its own header.
- Existing App tests use `LAZY_TIMEOUT = 20_000` for lazy page mounts; new component tests use the same.
- `node_modules` is a real directory of per-package symlinks into the main checkout (scoped packages
  one level deeper), plus writable `.vite`, `.vite-temp`, `.tmp`; `.bin` copied. It is git-ignored; never
  commit it. `package.json` and `package-lock.json` are byte-identical to the main checkout's.

## Not verified by this queue

No real fabric, no printing: the marker SVG is checked as well-formed XML and by geometry, not on paper or
in a browser's print dialog. Nesting quality is not optimal and not compared with any commercial nester.
Kit weights are only as good as the densities the user types. No Playwright.
