# Teepee calculator (hot-tent tarp tipi): spec

Date: 2026-12-21. Branch `feature/teepee-calculator`. Research: `docs/research/teepee/hot-tent-teepee-research.md` (section numbers below, "R§", refer to it).

## 1. What it is

A calculator page at `#/teepee` that works in two directions:

- **Forward**: a tarp size (one tarp, or 2–3 identical tarps sewn together) and a sector angle give the marking-out (compass centre, string radius, cut lines, overlap line, door mark, stove-jack mark, leftovers) and the tent it makes (diameter, height, wall angle, floor area, standing room, pole length).
- **Reverse**: a floor diameter plus a height (or a sector angle) give the sector to cut, the minimum rectangle, the standard tarps that take it, joined-tarp plans, and sewn strip and gore plans from yard goods.

Both directions show a 2D cut diagram and a 3D scene at scale with a box stove and pipe, a standing adult and a cot, each checked against the fabric.

## 2. Decisions

1. **Calculator page, not a pattern generator.** The "pattern" is one sector up to 6 m across that is marked on the tarp with a string, never printed and tiled. So there is no `Piece`, no project envelope, no SVG/PDF/DXF pattern export and no BOM. It is routed like the Kit builder (handled before the generator lookup, own header, not in `PATTERNS`).
2. **Seam allowance is still an input** (`seam_allowance`, mm, finite, ≥ 0) and is applied to geometry wherever something is sewn: joined-tarp sheet size and seam positions, strip count, gore cut width. Hem (`hem`) and overlap (`overlap`) are separate allowances applied to the cone. If this ever emits engine pieces it must follow Convention B (the hem and allowances are baked into the cut radius).
3. **3D: same stack, new light scene.** `FoldViewer` is a cloth simulator for millimetre-scale pieces; a 6 m cone is not a cloth problem. The scene uses the same libraries and conventions (three 0.169, `OrbitControls`, wheel engages on pointer-down, `ResizeObserver`, dispose on unmount, `role="img"`), built from primitives. No new dependency.
4. **Units**: internal millimetres as everywhere else. This page shows feet (small lengths in inches) or metres (small lengths in centimetres); default feet.
5. **Layouts**: the sector is always centred on one edge with its bisector square to that edge (R§3.5). For angles ≤ 180° the compass centre is on the edge; above 180° it moves in by `R·|cos(θ/2)|` and the missing wedge ("Pac-Man mouth") opens onto the edge. Both orientations of the sheet are tried. Tighter asymmetric placements are not searched.
6. **Defaults**: 16 × 20 ft tarp, 240° sector (the research's recommended range for that tarp) with a 6 in overlap at the door seam (owner decision 2026-12-21), no hem, no apex cut. That gives D 13.17 ft, h 7.52 ft, wall 48.8°, 136.3 sq ft. The vectors in section 4 marked "default cone" were computed with overlap 0; tests that use them set `overlap: 0`.
7. **Not modelled**: off-centre (egg-shaped) tipis (R§3.4), smoke flaps geometry, object-to-object collisions in the scene, catenary sag.

## 3. Files

```
src/lib/teepee/types.ts        contract (written with this spec; do not change without updating the spec)
src/lib/teepee/cone.ts         sector ↔ cone, fit on a sheet
src/lib/teepee/layout.ts       sheet joining, sector placement, cone → sheet mapping, leftovers
src/lib/teepee/scene.ts        door, stove jack, object fit
src/lib/teepee/plans.ts        standard tarps, reverse plans (tarps, strips, gores)
src/lib/teepee/model.ts        defaults, validation, computeTeepee
src/lib/teepee/format.ts       display formatting and unit conversion
src/lib/teepee/diagram.ts      cut diagram as an SVG string
src/lib/teepee/steps.ts        marking-out steps as text
src/lib/teepee/index.ts        re-exports
src/lib/teepee/__tests__/*.test.ts
src/components/teepee/scene3d.ts        THREE.Group builder (no React, no renderer)
src/components/teepee/TeepeeScene.tsx   renderer + controls + toggles
src/components/teepee/SliderField.tsx   NumericField + range input
src/components/teepee/TeepeeSettingsPanel.tsx
src/components/teepee/TeepeePage.tsx
src/components/teepee/__tests__/*.test.tsx
src/state/useTeepeeCalculator.ts
src/app/App.tsx                 route `teepee`
src/components/landing/LandingPage.tsx  "Planning tools" card
e2e/teepee.spec.ts
```

## 4. Maths (`src/lib/teepee`)

All lengths mm, all angles degrees at the API; convert to radians inside. `rad(d) = d·π/180`.

### 4.1 `cone.ts`

```ts
export const MIN_SECTOR_ANGLE = 120;
export const MAX_SECTOR_ANGLE = 330;

/** Bounding box of a sector centred on an edge, bisector square to it. */
export function sectorBox(cutRadius: number, cutAngle: number): { width: number; depth: number };
```
- `cutAngle ≤ 180`: `width = 2R·sin(θ/2)`, `depth = R`.
- `cutAngle > 180`: `width = 2R`, `depth = R·(1 + |cos(θ/2)|)`.

```ts
/** Largest cut radius a long × short sheet takes at this angle, and how it sits. */
export function maxCutRadius(sheetLong: number, sheetShort: number, cutAngle: number):
  { radius: number; rotated: boolean; limitedBy: 'along' | 'across' };
```
With `{width: wf, depth: df} = sectorBox(1, cutAngle)`: unrotated `Ra = min(long/wf, short/df)`; rotated (base edge = short side) `Rb = min(short/wf, long/df)`. Take the larger; on a tie take unrotated. `limitedBy` is `'along'` when the `…/wf` term is the smaller one (ties → `'along'`). Closed form, no bisection.

```ts
export interface ConeAllowances { hem: number; overlap: number; apexCut: number }
/** Null when the sector cannot close into a cone (slant ≤ 0, effective angle ≤ 0 or ≥ 360). */
export function coneFromSector(cutRadius: number, cutAngle: number, a: ConeAllowances): ConeGeometry | null;
```
- `slant = cutRadius − hem`
- `effRad = rad(cutAngle) − overlap/slant`; `effectiveAngle = deg(effRad)`
- `baseRadius = slant·effRad/(2π)`; `diameter = 2·baseRadius`
- `height = sqrt(slant² − baseRadius²)`
- `wallAngle = deg(acos(baseRadius/slant))`
- `floorArea = π·baseRadius²`
- `apexOpeningRadius = baseRadius·apexCut/slant`; `topHeight = height·(1 − apexCut/slant)`; null if `apexCut ≥ slant`.

```ts
/** Sector for a wanted floor diameter and height. Null if either is ≤ 0. */
export function sectorForDiameterHeight(diameter: number, height: number, a: ConeAllowances): { cutRadius: number; cutAngle: number } | null;
/** Sector for a wanted floor diameter at a chosen CUT angle. */
export function sectorForDiameterAngle(diameter: number, cutAngle: number, a: ConeAllowances): { cutRadius: number; cutAngle: number } | null;
```
- Height form: `r = D/2`, `slant = sqrt(r² + h²)`, `effRad = 2πr/slant`, `cutAngle = deg(effRad + overlap/slant)`, `cutRadius = slant + hem`.
- Angle form: `slant = (2πr + overlap)/rad(cutAngle)`, `cutRadius = slant + hem`.
- Round trip: `coneFromSector(sectorFor…(D, …))` returns `diameter = D` (and `height = h`) to 1e-6.

```ts
/** Integer angle in [MIN, MAX] with the largest floor area whose cone height is ≥ minHeight; null when none reaches it. */
export function roomiestAngle(sheetLong: number, sheetShort: number, a: ConeAllowances, minHeight: number): number | null;
```
Scan every whole degree; for each, `maxCutRadius` then `coneFromSector`.

```ts
/** The angle that uses the whole sheet (radius = long/2, depth = short): cos(θ/2) = 1 − 2·short/long, clamped to [180, 330]. */
export function wholeTarpAngle(sheetLong: number, sheetShort: number): number;
```
This is the Far North "modified tipi" (transcript `wtLdMIaIIFw`): mark the middle of the long edge, swing R = half the long edge to find the top of the plain semicircle on the centre line, move the centre to that point and swing the same R again; the cut lines run from the new centre to where the arc meets the near edge. On his 12 × 16 ft tarp that is exactly the θ > 180 layout of decision 5 at 240° (centre 8 ft from one long edge, 4 ft from the other). 16 × 20 → 253.74°.

Test vectors (feet shown; tests multiply by 304.8; tolerance 1e-3 relative unless given):

| sheet | θ | cut R | rotated | D | h | wall° | area ft² |
|---|---|---|---|---|---|---|---|
| 16 × 20 | 180 | 10 | no | 10 | 8.6603 | 60 | 78.54 |
| 16 × 20 | 240 | 10 | no | 13.3333 | 7.4536 | 48.190 | 139.63 |
| 16 × 20 | 270 | 9.3726 | no | 14.0589 | 6.1994 | 41.410 | 155.24 |
| 16 × 20 | 300 | 8.5744 | no | 14.2906 | 4.7397 | 33.557 | 160.40 |
| 12 × 16 | 240 | 8 | no | 10.6667 | 5.9628 | 48.190 | 89.36 |
| 20 × 30 | 220 | 14.9029 | no | 18.2147 | 11.7963 | 52.330 | 260.57 |
| 10 × 20 | 180 | 10 | no | 10 | 8.6603 | 60 | 78.54 |
| 10 × 12 | 270 | 5.8579 | no | 8.7868 | 3.8746 | 41.410 | 60.64 |

- Overlap 1 ft, R 10 ft, θ 180: effective 174.2704°, D 9.6817, h 8.7502, area 73.619. θ 240: D 13.0150, h 7.5929.
- mm case: cutRadius 3048, θ 240, hem 50.8, overlap 152.4, apexCut 101.6 → slant 2997.2, effective 237.087°, baseRadius 1973.878, height 2255.441, wall 48.809°, apexOpeningRadius 66.911, topHeight 2178.985.
- Reverse (ft): D 12 h 8 → R 10, θ 216, box 20 × 13.0902. D 12 h 6 → R 8.4853, θ 254.558, box 16.9706 × 13.6248. D 12 h 10 → R 11.6619, θ 185.218. D 10 θ 240 → R 7.5, box 15 × 11.25. D 8 θ 270 → R 5.3333, box 10.6667 × 9.1046.
- `limitedBy`: 16 × 20 at 180 → `'along'`; 10 × 20 at 180 → `'along'` (tie); 16 × 20 at 270 → `'across'`.
- A 10 × 10 sheet at 180: radius 5, not rotated (tie).

### 4.2 `layout.ts`

```ts
/** Sheet made by sewing `count` identical width × length tarps along their long or short edges. */
export function joinSheets(width: number, length: number, count: number, joinEdge: 'long' | 'short', seamAllowance: number):
  { long: number; short: number; seamsOn: 'long' | 'short' | null; seamOffsets: number[] };
```
Sort so `w ≤ l`. `count = 1` → `{long: l, short: w, seamsOn: null, seamOffsets: []}`. Joined along the **long** edges the tarps stack across their width: joined dimension `J = count·w − 2·sa·(count − 1)`, other dimension `l`. Joined along the **short** edges: `J = count·l − 2·sa·(count − 1)`, other `w`. Seam k (1 … count−1) sits at `k·d − (2k − 1)·sa` along the joined dimension, where `d` is the single-tarp dimension that was multiplied. `long = max(J, other)`, `short = min`; `seamsOn` says which of the two is the joined dimension (`'long'` on a tie).
- 16 × 20 ft ×2, long edges, sa 12.7: J = 2·4876.8 − 25.4 = 9728.2; long 9728.2, short 6096, seamsOn `'long'`, seamOffsets [4864.1].
- 10 × 12 ft ×2, long edges, sa 0: J = 6096 (20 ft) vs other 3657.6 → long 6096, seamsOn `'long'`, offsets [3048].

```ts
export function layoutSector(sheet: { long: number; short: number; seamsOn: 'long' | 'short' | null; seamOffsets: number[] },
  cutRadius: number, cutAngle: number, placement: { rotated: boolean; limitedBy: 'along' | 'across' }): SectorLayout;
```
- `sheetAlong = rotated ? short : long`, `sheetAcross` the other.
- `box = sectorBox(cutRadius, cutAngle)`.
- `apex = { x: sheetAlong/2, y: cutAngle ≤ 180 ? 0 : cutRadius·|cos(θ/2)| }`.
- `edgeB = apex + R·(cos(90 − θ/2), sin(90 − θ/2))`, `edgeA = apex + R·(cos(90 + θ/2), sin(90 + θ/2))`.
- Seams: if the joined dimension is the base edge (`seamsOn === 'long'` and not rotated, or `'short'` and rotated) each offset is `{axis: 'across', offset}`; otherwise `{axis: 'along', offset}`.
- 16 × 20 ft, R 10 ft, θ 240: apex (3048, 1524), edgeB (5687.645, 0), edgeA (408.355, 0), box 6096 × 4572.
- θ 180, R 10 ft: apex (3048, 0), edgeB (6096, 0), edgeA (0, 0).

```ts
/** Sheet point for a place on the cone: bearing round the tent (0 = door seam, counter-clockwise from above) and distance from the apex down the fabric. */
export function coneToSheet(layout: SectorLayout, cone: ConeGeometry, bearing: number, slantFromApex: number): Point2;
```
The door seam is where edge B lands; all the overlap is taken on edge A's side. Direction on the sheet `= (90 − cutAngle/2) + (bearing mod 360)/360 · effectiveAngle`; point `= apex + slantFromApex·(cos, sin)`.
- 16 × 20, R 10 ft, θ 240, no overlap, bearing 90, slant 1104.9 → (4004.871, 2076.45).

```ts
export function leftovers(layout: SectorLayout, cone: ConeGeometry): Leftover[];
```
Only pieces with both sides ≥ 25 mm are listed, in this order:
- `far-strip`: `sheetAlong × (sheetAcross − box.depth)`, count 1, use "Door flap, sod skirt or storm flap strips".
- `side-strips`: `((sheetAlong − box.width)/2) × box.depth`, count 2, use "Stake loops, reinforcing patches, stuff sack".
- `mouth-wedge` (θ > 180 only): triangle, `width = 2R·sin(θ/2)` (base on the edge), `length = R·|cos(θ/2)|`, `area = width·length/2`, count 1, use "Door flap: it is already the shape of the opening".
- `corners`: count 2, `area = (box.width·box.depth − sectorArea − mouthArea)/2` with `sectorArea = rad(θ)/2·R²`; bounding size `width = box.width/2`, `length = box.depth`; use "Smoke flaps, pole-cap and stake-loop patches".
- 16 × 20 ft at 240, R 10 ft: far-strip 6096 × 304.8; no side strips; mouth-wedge 5279.291 × 1524; corners area 2 195 262.58 mm² each (4 390 525.17 total).
- 16 × 20 ft at 180: far-strip 6096 × 1828.8 (6 × 20 ft); corners R²(1 − π/4) = 1 993 716 mm² each (21.46 ft²), no mouth wedge.

### 4.3 `scene.ts`

Plan coordinates: x towards the door, y to its left seen from above. `polar(offset, bearing) = (offset·cos, offset·sin)`.

```ts
export function doorFor(cone: ConeGeometry, doorHeight: number, doorWidth: number): DoorResult;
```
`height = min(doorHeight, 0.9·cone.height, cone.topHeight)`; `slantHeight = height/sin(wallAngle)`; `topFromApex = slant − slantHeight`; `wedgeAngle = deg(doorWidth/baseRadius)`; `topWidth = doorWidth·(1 − slantHeight/slant)`.
- Default cone (R 3048, θ 240), door 1219.2 × 762: slantHeight 1635.728, topFromApex 1412.272, wedge 21.486°, topWidth 353.068.

```ts
export function objectFit(cone: ConeGeometry, id: SceneObjectId, offset: number, bearing: number,
  radial: number, tangential: number, top: number, requiredClearance: number): ObjectFit;
```
The footprint is a rectangle centred at `polar(offset, bearing)`, `radial` long in the radial direction, `tangential` across. Its four corners are at radial coordinate `offset ± radial/2` and tangential `± tangential/2`; the corner distance from the centre line is `ρ = hypot(offset ± radial/2, tangential/2)`. For each corner, horizontal gap `g = baseRadius·(1 − top/height) − ρ`, perpendicular distance `g·sin(wallAngle)`. `clearance` = the smallest; `fits = clearance ≥ requiredClearance`.

```ts
export function sceneFit(cone: ConeGeometry, i: TeepeeInputs): SceneFit;
```
- stove: `radial = stove_length`, `tangential = stove_width`, `top = stove_leg + stove_height`, required `stove_clearance`.
- person: `radial = 280`, `tangential = 460`, `top = person_height`, required 0.
- cot: `radial = cot_width`, `tangential = cot_length` (it lies across the radius), `top = cot_height`, required 0.
- `standingRadius = max(0, baseRadius·(1 − (person_height + 50)/height))`.
- Default cone, defaults of §4.5: stove clearance 631.844 (fits), person 94.670 (fits), cot 41.718 (fits), standingRadius 351.550.

```ts
export function jackFor(cone: ConeGeometry, layout: SectorLayout, i: TeepeeInputs): JackResult | null;
```
Null when `pipe_diameter ≤ 0`. The pipe rises from the end of the stove nearest the wall: `pipeOffset = max(0, stove_offset + stove_length/2 − pipe_diameter)`. `throughApex = pipeOffset < pipe_diameter`. Otherwise `height = cone.height·(1 − pipeOffset/baseRadius)`, `slantFromApex = slant·pipeOffset/baseRadius`. `holeMinor = pipe_diameter + 50.8`, `holeMajor = holeMinor/cos(wallAngle)`, `patchSize = max(457.2, holeMajor + 150)`, `sheetPoint = coneToSheet(layout, cone, stove_bearing, slantFromApex)`. When `throughApex`: `height = cone.height`, `slantFromApex = 0`, `sheetPoint = null`. If `pipeOffset ≥ baseRadius` return null (the stove is outside the tent; the fit check already reports it).
- Defaults: pipeOffset 736.6, height 1448.301, slantFromApex 1104.9, holeMinor 127, holeMajor 190.5, patchSize 457.2, sheetPoint (4004.871, 2076.45).

### 4.4 `plans.ts`

```ts
export const STANDARD_TARPS: TarpSize[];
```
US (ft, `system: 'us'`, id `us-WxL`, label `W × L ft`): 5×7, 6×8, 8×10, 10×10, 10×12, 10×14, 10×20, 12×16, 12×20, 12×24, 15×20, 16×20, 16×24, 20×20, 20×30, 20×40, 30×40, 40×60. Metric (m, `system: 'metric'`, id `m-WxL`, label `W × L m`): 2×3, 3×3, 3×4, 4×4, 4×5, 4×6, 5×5, 5×6, 6×8. 27 entries, `width ≤ length`, in mm.

```ts
export function planReverse(cutRadius: number, cutAngle: number, a: ConeAllowances, seamAllowance: number, fabricWidth: number): ReversePlan;
```
- `minTarp`: `sectorBox` sorted short/long.
- `singleTarps`: every standard tarp with `maxCutRadius(length, width, cutAngle).radius ≥ cutRadius − 1e-6`, sorted by area then id, first three; `count 1`, `joinEdge null`.
- `nearMiss`: among tarps that do **not** fit, the one with the largest `maxCutRadius`; its `cone = coneFromSector(thatRadius, cutAngle, a)`. Null if none or the cone is null.
- `joinedTarps`: for every standard tarp, `count ∈ {2, 3}`, `joinEdge ∈ {long, short}`: `joinSheets` then `maxCutRadius`; keep fits; drop any whose single tarp already fits; sort by total area (`count·width·length`), then count, then id; first three.
- `strips`: null when `fabricWidth ≤ 2·seamAllowance`. For each direction, the strips tile the bounding box: `along` strips are parallel to the base edge and stack up the depth (`span = box.depth`, strip length runs along `box.width`); `across` strips stack along the width. `count = max(1, ceil((span − 2·sa)/(fabricWidth − 2·sa)))`. Strip k covers the band from `k·(fabricWidth − 2·sa)` to that plus `fabricWidth` (clamped to the span). Its cut length is the sector's extent in the other direction inside that band, plus `2·sa`, rounded **up** to a multiple of 25.4. Get the extent by sampling the sector outline (apex, both straight edges at 200 steps each, the arc every 0.25°), keeping the points whose band coordinate falls inside the band, and taking max − min of the other coordinate; a band that catches no point has length 0 and is dropped from `lengths` and from `count`. Pick the direction with the smaller `totalLength` (tie → `along`).
- `gores`: smallest `count ≥ 1` with `cutWidth = 2R·sin(rad(min(cutAngle/count, 180))/2) + 2·sa ≤ fabricWidth` (a gore past 180° is a full 2R wide) (search to 72; null if none). `perRow = floor(2·fabricWidth/cutWidth − 1)`, at least 1. `totalLength = ceil(count/perRow)·cutRadius`.

Vectors, D 12 ft / h 8 ft (cutRadius 3048, θ 216), sa 12.7, fabric 1524:
- minTarp 3989.884 × 6096 (13.09 × 20 ft).
- singleTarps, in order: `us-15x20`, `us-16x20`, `us-16x24` (the 5 × 6 m and 4 × 6 m tarps are 19.69 ft long, just too short).
- gores: count 8, apexAngle 27, hemChord 1423.083, cutWidth 1448.483, perRow 1, totalLength 24384.
- strips: `along` needs 3 strips, `across` 5; the chosen direction is whichever totals less, every length is a multiple of 25.4 and ≤ 6096 + 25.4 + 25.4.
- nearMiss is a tarp with `maxCutRadius < 3048`, and its cone diameter < 3657.6.

### 4.5 `model.ts`

```ts
export const DEFAULT_TEEPEE_INPUTS: TeepeeInputs;
export function validateTeepeeInputs(i: TeepeeInputs): TeepeeWarning[];   // severity 'error' only
export function computeTeepee(i: TeepeeInputs): TeepeeResult;
/** Forward inputs that reproduce a reverse plan on a chosen tarp option (mode 'forward', tarp size, count, join edge, sector angle rounded to four decimals so a zero-spare plan cannot tip under the target). */
export function forwardInputsFor(i: TeepeeInputs, option: TarpOption, cutAngle: number): TeepeeInputs;
```

Defaults (mm): mode `forward`, units `ft`; tarp 4876.8 × 6096, count 1, join `long`, sector_angle 240; target_diameter 3657.6, reverse_by `height`, target_height 2438.4, target_angle 240, fabric_width 1524; hem 0, overlap 152.4, apex_cut 0, seam_allowance 12.7; door 1219.2 high × 762 wide; stove 406.4 long × 228.6 wide × 254 high on 152.4 legs, pipe 76.2, clearance 457.2, offset 609.6, bearing 90; person 1828.8, offset 0, bearing 0; cot 1900 × 680 × 450, offset 914.4, bearing 270.

Validation (each an error with `field`): every numeric field finite; `seam_allowance`, `hem`, `overlap`, `apex_cut`, offsets ≥ 0; tarp sides, target diameter, target height, fabric width, door and object sizes > 0; `tarp_count` an integer 1–3; `sector_angle` and `target_angle` within [120, 330]; modes and enums one of their values. `computeTeepee` returns `{ok: false, errors}` when any exist.

Forward: `joinSheets` → `maxCutRadius(long, short, sector_angle)` → `coneFromSector(radius, sector_angle, …)` → `layoutSector`. Reverse: `sectorForDiameterHeight` or `sectorForDiameterAngle`; if the resulting cut angle is outside [120, 330] return an error on `target_height` ("That height needs a θ° sector; the calculator covers 120–330°. Lower/raise the height."); the layout is on a sheet of exactly the minimum box (`long = max(box)`, `short = min`, placement from `maxCutRadius` of that sheet), `reverse = planReverse(...)`. A null cone is an error on `overlap`.

Warnings (ids; `info` unless marked):
- `no-overlap` when overlap is 0: "The straight edges only just meet. Add 4–6 in of overlap so the door seam seals."
- `shallow-wall` (warning) when wallAngle < 35: sheds rain and snow poorly.
- `long-pole` (warning) when poleLength > 3048: a pole over 10 ft is hard to find; use a larger angle or hang the apex.
- `sitting-height` when height < person_height.
- `short-side-limits` (forward) when `limitedBy === 'across'`: the depth limits the radius; a smaller angle would use more of the long edge.
- `crawl-door` when door.topWidth < 300.
- `stove-clearance` (warning, field `stove_offset`) when the stove does not fit; `person-fit` (field `person_offset`), `cot-fit` (field `cot_offset`) likewise.
- `pipe-apex` when `jack.throughApex`: the pipe leaves through the apex, so there is no centre pole; cut the apex opening for it.
- `poly-melts` always: poly tarp melts; the jack needs a heat-proof patch (at least 18 in square) and the pipe a spark arrestor well above the fabric.

Tests: defaults give `ok`, cone D 4015.490, h 2293.309 (effective angle 237.135°); with overlap 0, D 4064, h 2271.845, and 16 × 20 at 180 gives D 3048, h 2639.645; reverse defaults give cutRadius 3048, cutAngle 218.865 (216 with overlap 0), `reverse.singleTarps[0].tarp.id === 'us-15x20'`; `forwardInputsFor` of a reverse plan, run forward, gives a cone whose diameter is ≥ the target (the tarp is at least big enough); each validation rule; each warning id appears under its condition.

### 4.6 `format.ts`

```ts
export function formatLength(mm: number, units: TeepeeUnits, size?: 'big' | 'small'): string;
export function formatArea(mm2: number, units: TeepeeUnits): string;
export function formatAngle(deg: number): string;               // one decimal, "48.2°"
export function toDisplay(mm: number, units: TeepeeUnits, size: 'big' | 'small'): number;   // 4-decimal rounding
export function fromDisplay(v: number, units: TeepeeUnits, size: 'big' | 'small'): number;
export function unitLabel(units: TeepeeUnits, size: 'big' | 'small'): string;                // ft / in / m / cm
```
- `ft` big: `8.66 ft (8′ 8″)`: two decimals, then feet and inches to the nearest inch (12″ carries into the feet); a whole number of feet is just `10 ft`; under one foot it falls back to the small format (`5.87 in`). `ft` small: `6 in` (up to two decimals, trailing zeros dropped). `m` big: `2.64 m`. `m` small: `15.2 cm` (one decimal, trailing zero dropped).
- Area: `139.6 sq ft` / `12.97 m²`.
- Vectors: 2639.652 → `8.66 ft (8′ 8″)`; 3048 → `10 ft`; 3640 (11.942 ft) → `11.94 ft (11′ 11″)`; 3655 → `11.99 ft (12′ 0″)`; 152.4 small → `6 in`; 2639.652 m big → `2.64 m`.

### 4.7 `diagram.ts`

```ts
export function cutDiagramSvg(model: TeepeeModel): string;
```
A standalone `<svg xmlns=… viewBox=… role="img" aria-label="Cut diagram">`. Sheet y is flipped so the base edge is at the bottom. Margin 17 % of the larger sheet side. Stroke widths and font size scale with the sheet (font = larger side / 34). Elements, each in a `<g data-part="…">`:
- `sheet`: the rectangle; `seams`: dashed lines for each `layout.seams`.
- `sector`: one closed path (apex → edge B → arc → edge A → apex), light fill, solid stroke. The arc is an SVG `A` command with the large-arc flag set when θ > 180.
- `hem` (when hem > 0): dashed arc at `cone.slant`. `apex-cut` (when apex_cut > 0): arc at that radius.
- `overlap` (when overlap > 0): dashed line from the apex at direction `90 + θ/2 − (cutAngle − effectiveAngle)` to the cut radius, labelled "overlap to here".
- `door`: a tick across edge B and across edge A at `door.topFromApex` from the apex, labelled "door top".
- `jack` (when `jack.sheetPoint`): an ellipse `holeMinor × holeMajor`, major axis along the radius through it, plus the patch square outline, labelled "stove jack".
- `apex`: a dot and cross-hair, labelled "centre".
- `dims`: text labels: each sheet side with its formatted length; the radius along the bisector ("string R = …"); the centre's distance from the left corner along the base edge and, when > 0, its distance in from the edge; for θ > 180 the distance from each corner to where the cut lines meet the edge; the sector angle at the apex.
- `leftovers`: each leftover's label placed inside its region (far strip, mouth wedge, corners), omitted when the region is smaller than 3 font heights.
Numbers in the SVG are rounded to 0.1. No user strings are interpolated (labels come from this module and `formatLength`).

Tests: string starts with `<svg`, parses with `DOMParser` as `image/svg+xml` with no `parsererror`; has `data-part="sheet"`, `sector`, `apex`, `door`, `dims`; contains `string R = 10 ft` for the 16 × 20 default; `hem`, `overlap`, `apex-cut`, `seams`, `jack` parts appear only under their conditions; the large-arc flag is 1 at 240 and 0 at 150; every numeric attribute is finite (no `NaN`, no `Infinity`) across angles 120, 180, 181, 240, 330.

### 4.8 `steps.ts`

```ts
export function markingSteps(model: TeepeeModel): string[];
```
Plain sentences with real numbers in the model's units, in build order: (joined tarps: sew first, seam allowance, where the seams fall) → find the centre (distance along which edge, distance in) → tie the string at R and sweep the arc → snap the two straight cut lines (for θ > 180: to the marks on the edge at the stated corner distances; for θ ≤ 180 at 180 they are the edge itself; below 180 give the angle each makes with the edge) → apex cut or apex loop → mark the hem fold → mark the overlap line → mark the door top on both edges → mark the stove jack (distance from the apex, distance from edge B measured along the arc at that radius, hole size, patch size) or say it leaves through the apex → cut → what to make from each leftover → pole length. Reverse mode starts with "Start from a sheet at least short × long".
Tests: default model gives ≥ 8 steps, one contains `10 ft`, one mentions the door, one the stove jack; a 180° model says the straight edges are the tarp edge; no step contains `NaN` or `undefined`.

## 5. 3D scene (`src/components/teepee`)

### 5.1 `scene3d.ts`

```ts
export interface SceneOptions { showStove: boolean; showPerson: boolean; showCot: boolean; showTent: boolean }
export function buildTeepeeGroup(model: TeepeeModel, options: SceneOptions): THREE.Group;
export function sceneObjectNames(group: THREE.Group): string[];   // names of the group's direct children, sorted
```
Scene units mm; **Y up**; plan x → scene X (door towards +X), plan y → scene −Z. Direct children of the group, each a named `THREE.Group`:
- `ground`: a disc of radius `1.25·baseRadius`, and a thin ring at `fit.standingRadius` (omitted when 0) just above it.
- `tent` (when `showTent`): two open-ended `CylinderGeometry` frusta, double-sided, translucent (opacity 0.45), 96 radial segments. Lower band from the floor to the door top with a gap of `door.wedgeAngle` centred on +X (use `thetaStart`/`thetaLength`; mind that three measures theta from +Z towards +X). Upper band from the door top to `cone.topHeight`, full circle, top radius `apexOpeningRadius`. Plus a line along the door seam from the door top to the top.
- `stove` (when `showStove`): firebox box, four legs, a door plate on the end facing the centre; `pipe` is a separate named child: a vertical cylinder from the stove top to 450 mm above the point where it meets the fabric (`jack.height`, or `cone.topHeight` + 450 through the apex), with a slightly wider short collar at the fabric (the jack).
- `person` (when `showPerson`): simple figure from primitives (legs, torso, arms, head) `person_height` tall, 460 wide at the shoulders, turned to its bearing (shoulders across the radius, as the fit check assumes; facing the door at bearing 0).
- `cot` (when `showCot`): a bed slab `cot_length × cot_width` at `cot_height` on three leg frames, long axis across the radius.
Objects are placed at `polar(offset, bearing)` and turned so the stove's length and the cot's width lie along the radius. An object whose `ObjectFit.fits` is false gets a red material.
`group.userData.bounds = { radius: 1.25·baseRadius, height: cone.height }`.

Tests (vitest, no renderer): names for all-on are `['cot','ground','person','pipe','stove','tent']`; switching one off removes it (and `pipe` with the stove); the person's bounding box height equals `person_height` ± 1; the stove's bounding-box centre is at plan (0, 609.6) → scene (0, ·, −609.6) ± 1 for the defaults; the tent's bounding box is `2·baseRadius` wide and `topHeight` tall ± 1 %; an unfitting cot (offset 3000) has a material whose colour differs from a fitting one.

### 5.2 `TeepeeScene.tsx`

`<TeepeeScene model height={460} />`: mirrors `FoldViewer`'s renderer set-up (antialias, alpha, pixel ratio ≤ 2, `OrbitControls` with damping, zoom enabled only after pointer-down and released on pointer-leave, `ResizeObserver`, full disposal and `forceContextLoss` on unmount). Camera: perspective 40°, near 50, far 200 000, placed to frame `userData.bounds`, target at half the height. Lights as in `FoldViewer`. If WebGL context creation throws, show "The 3D scene needs WebGL." instead.

Markup: wrapper `data-testid="teepee-scene"` with `data-objects` = `sceneObjectNames(group).join(',')`, updated after every rebuild; the mount `role="img" aria-label="3D teepee scene"`; under it four checkboxes labelled `tent`, `stove`, `person`, `cot`, a "reset view" button, and the hint "drag to orbit; click first, then wheel to zoom". A `data-testid="teepee-fit"` list states, for each object, fits or not and the clearance in display units, plus the standing-circle diameter.

## 6. Page

### 6.1 State: `useTeepeeCalculator()`

`{ inputs, update(patch), reset() }`, persisted to `localStorage['stitchsmith.teepee.calculator']` as `{ version: 1, inputs }`. On load, merge saved inputs over the defaults key by key, keeping a saved value only when its type matches the default's; anything else falls back. Storage errors are swallowed.

### 6.2 `TeepeeSettingsPanel`

Uses the shared field primitives. `SliderField` = `NumericField` + `<input type="range" aria-label="{label} slider">` sharing min/max/step. All length fields show display units via `toDisplay`/`fromDisplay`; a cleared box keeps the previous value.
- Direction: `ChoiceField` "Direction": "Tarp → tent" / "Tent → tarp".
- Units: `ChoiceField` "Units": ft / m.
- Forward group "Tarp": Tarp width, Tarp length (big units); "Standard size" `SelectField` filling both; "Tarps sewn together" choice 1 / 2 / 3 and "Joined along" long / short edges (shown when > 1); "Sector angle" `SliderField` 120–330 step 1 with preset buttons `180° tallest`, `220°`, `240° balanced`, `270° widest`, `Whole tarp` (`wholeTarpAngle` of the joined sheet, rounded down to 0.1°) and `Roomiest standing` (uses `roomiestAngle` with `person_height + 150`, disabled when null).
- Reverse group "Tent": Floor diameter slider (big units; 4–30 ft), "Set" choice height / sector angle, then Height slider (3–16 ft) or Sector angle slider; Fabric width (small units).
- "Allowances" (collapsible, closed): Hem, Overlap at the hem, Apex cut radius, Seam allowance (small units).
- "Door" (collapsible, closed): Door height, Door width.
- "Stove" (collapsible, closed): length, width, firebox height, leg height, pipe diameter, clearance, distance from centre (slider 0 – floor radius), bearing (slider 0–359).
- "Person and cot" (collapsible, closed): person height, person distance and bearing sliders; cot length, width, height, distance and bearing sliders.
- "Reset to defaults" button.

### 6.3 `TeepeePage`

Heading `Teepee calculator` (h1). Two columns on wide screens: settings left (max 22 rem), results right; stacked on narrow.
Results, top to bottom:
1. Errors (when `!ok`): `WarningsPanel` with the errors; nothing else renders below except the settings.
2. `data-testid="teepee-results"`: a row of big numbers, each with `data-testid`: `result-diameter`, `result-height`, `result-wall-angle`, `result-floor-area`, `result-radius` ("String radius"), `result-sector` ("Sector angle", cut and effective), `result-pole`, `result-standing` (standing-circle diameter).
3. Reverse only, `data-testid="teepee-plan"`: minimum tarp; "Standard tarps that fit" list (each with a "Use this tarp" button that applies `forwardInputsFor`); the near miss ("16 × 20 ft is the closest smaller: it makes D × h"); joined-tarp plans (also with "Use this tarp"); strip plan; gore plan.
4. Cut diagram: `data-testid="teepee-diagram"`, the SVG injected with `dangerouslySetInnerHTML`, and a "Download diagram (SVG)" button (`downloadTextFile('teepee-cut-diagram.svg', …, 'image/svg+xml')`).
5. `TeepeeScene`.
6. `WarningsPanel` (warnings and info).
7. "Marking out" ordered list from `markingSteps`, `data-testid="teepee-steps"`.
8. "Leftovers" table, `data-testid="teepee-leftovers"`.
9. `DerivedNumbers` with door and stove-jack numbers.

### 6.4 Routing

In `App.tsx`: `View` gains `'teepee'`; `routeFromHash` returns it for `#/teepee` (before the pattern lookup); title `StitchSmith — Teepee calculator`; the header is the Kit-style one with the subtitle "Teepee calculator"; the page is lazy-loaded. The landing header gets a second link "Teepee calculator" (`href="#/teepee"`) beside "Kit builder", and `LandingPage` gets a "Planning tools" section (after the generator groups, hidden when the search query matches neither tool) with a link card for each of Kit builder and Teepee calculator.

Tests: `#/teepee` renders the h1; the landing link exists and points at `#/teepee`; the title is set; "Back to home" returns; existing kit-route tests still pass.

## 7. End-to-end (`e2e/teepee.spec.ts`)

1. Forward: open `#/teepee`, set tarp 16 × 20 ft: the defaults (240°, 6 in overlap) show `13.17 ft` and `7.52 ft`. With overlap set to 0, sector 180 → `result-diameter` contains `10 ft`, `result-height` contains `8.66 ft`; sector 240 → `13.33 ft` and `7.45 ft`.
2. Reverse: switch to "Tent → tarp", diameter 12 ft, height 8 ft → `result-radius` contains `10 ft`, `result-sector` contains `218.9` (cut) and `216` (after overlap), `teepee-plan` contains `13.33 ft` and `20 ft`, lists `15 × 20 ft` and `16 × 20 ft`. Click "Use this tarp" on 16 × 20 → direction is forward and `result-diameter` is at least 12 ft.
3. Scene: one canvas inside `teepee-scene`; no "needs WebGL"; `data-objects` contains `tent`, `stove`, `pipe`, `person`, `cot`; the canvas is not blank (screenshot differs from one taken after unticking `person`, and `data-objects` drops `person`).
4. Diagram: `teepee-diagram svg` is visible and contains `[data-part="sector"]`, `[data-part="apex"]` and the text `string R`.
5. No page errors or console errors throughout.
6. Screenshots of forward and reverse pages to `docs/plans/teepee-screens/`.
The existing `e2e/3d-assembly.spec.ts` must still pass.

## 8. Tickets

- **A** maths: `cone.ts`, `layout.ts`, `scene.ts`, `plans.ts`, `model.ts`, `format.ts`, `index.ts` + tests.
- **B** drawing: `diagram.ts`, `steps.ts` + tests (after A).
- **C** 3D: `scene3d.ts`, `TeepeeScene.tsx` + tests (after A).
- **D** page: state hook, settings panel, page, routing, landing + tests (after B and C).
- **E** e2e spec and screenshots (after D).
- **F** review against this spec.

---

# v2: goal picker, option cards and saved tarps (2026-12-21, owner decisions)

The page now opens on a choice of goal instead of a Direction toggle. Everything in sections 1–7 still holds unless this section replaces it; the maths of sections 4.1–4.6 is unchanged.

## v2.1 Decisions

1. **Three goals.** `most` "Use most of my tarp", `size` "Build to a size", `angle` "Pick my own angle" (the v1 forward controls, joining included). `mode` in `TeepeeInputs` is derived from the goal: `size` → `reverse`, the other two → `forward`. The Direction toggle is removed.
2. **Tallest person** is the existing `person_height` input (default 6 ft, already persisted with the inputs). It is shown on the `most` and `size` goal forms, drives the standing option and the standing circle, and is the figure in the 3D scene.
3. **Width means floor diameter.** "7 ft tall, 8 ft wide" is `target_height` 7 ft, `target_diameter` 8 ft.
4. **Option cards (goal `most`)**, single tarp only (the page computes with `tarp_count` 1 while this goal is open; the stored value is left alone):
   - *Biggest floor*: the whole-degree angle in [120, 330] with the largest floor area whose wall angle is at least 35° (`MIN_WALL_ANGLE`, the same threshold as the `shallow-wall` warning). Judgment call: without that floor on the wall angle the answer is always the 330° limit, a 3.4 ft high pancake that sheds no rain.
   - *Tallest*: the whole-degree angle in [180, 330] with the greatest height. Judgment call: below a half circle the cut is a narrow spike (120° on 16 × 20 is 10.9 ft high and 7.5 ft across) and wastes more tarp, so the search starts at 180°; in practice this is the classic half circle.
   - *Best standing room*: `roomiestAngle(long, short, allowances, person_height + 150)`: the largest floor that still peaks 150 mm above the tallest person. Null when the tarp cannot do it; the card then says so and its button is disabled.
   - Ties go to the smaller angle.
5. **Waste %** = 100 × (1 − sector area / sheet area), sector area = rad(θ)/2 · R² at the cut radius.
6. **Saved-tarp check (goal `size`)**: a saved tarp fits when `maxCutRadius` at the plan's cut angle is ≥ the cut radius. "Spare" is the share of the tarp's area beyond the minimum rectangle, 100 × (1 − minShort·minLong / (width·length)). When it does not fit, "too small by" is how much each side falls short of the minimum rectangle (sorted sides compared with sorted sides).
7. **Storage**: goal is stored with the calculator inputs (`stitchsmith.teepee.calculator`, `{ version: 1, inputs, goal }`); saved tarps under `stitchsmith.teepee.tarps` as `{ version: 1, tarps: SavedTarp[] }`.
8. **Deep links**: `#/teepee?goal=most|size|angle`. The hash is the source of truth while the page is open; with no `goal` in the hash the stored goal is restored (and written to the hash); "change goal" clears both and shows the cards.

## v2.2 Maths: `src/lib/teepee/goals.ts`

```ts
export const MIN_WALL_ANGLE = 35;
export function wastePercent(sheetLong: number, sheetShort: number, cutRadius: number, cutAngle: number): number;
export function tarpGoalOptions(sideA: number, sideB: number, a: ConeAllowances, personHeight: number): TarpGoalOption[];
export function checkSavedTarp(tarp: SavedTarp, cutRadius: number, cutAngle: number): SavedTarpCheck;
```
`tarpGoalOptions` sorts the two sides, always returns three entries in the order biggest-floor, tallest, standing, with titles "Biggest floor", "Tallest", "Best standing room", and returns `angle: null, cone: null, wastePercent: null` for an option nothing satisfies or when a side is not a positive finite number. Types are in `types.ts`.

`cutDiagramSvg(model, { compact: true })` draws the thumbnail: sheet, seams, sector, apex dot, door ticks and the jack ellipse, with no text at all and no `dims` or `leftovers` groups.

Literal cases (in `__tests__/goals.test.ts`, written before the code), 16 × 20 ft tarp, 6 in overlap, 6 ft person:

| option | angle | cut R mm | floor | height | area | wall | waste |
|---|---|---|---|---|---|---|---|
| Biggest floor | 298° | 2625.935 | 14.10 ft | 4.95 ft | 156.23 sq ft | 35.06° | 39.68 % |
| Tallest | 180° | 3048 | 9.84 ft | 8.71 ft | 76.06 sq ft | 60.53° | 50.91 % |
| Best standing room | 254° | 3044.546 | 13.94 ft | 7.16 ft | 152.53 sq ft | 45.77° | 30.89 % |

D 8 ft / h 7 ft with the 6 in overlap: cut radius 2457.376 mm (8.06 ft), cut angle 182.163° (178.610° after overlap), minimum sheet 8.21 × 16.12 ft. Saved tarps: 16 × 20 fits, 58.61 % spare; 10 × 20 fits, 33.77 %; 10 × 12 too small by 49.49 in on the long side; 8 × 16 too small by 1.49 in long and 2.57 in short.

## v2.3 State

- `useTeepeeCalculator()` gains `goal: TeepeeGoal | null` and `setGoal(goal | null)`. Setting a goal also patches the inputs: `size` → `mode: 'reverse'`; `most` and `angle` → `mode: 'forward'`. The single-tarp rule of `most` is applied by the page when it computes (`tarp_count: 1` for display), not stored, so a joined set-up in `angle` survives a visit to `most`. A stored goal that is not one of the three is read as null. `reset()` restores the default inputs but keeps the goal (and re-applies its patch).
- `useSavedTarps()` → `{ tarps, add(label, width, length), remove(id) }`. `add` sorts the sides (width = short), trims the label (an empty label becomes the size, e.g. `16 × 20 ft` or `4 × 5 m` using whole or one-decimal numbers), gives a unique id, appends and persists. Sizes that are not positive finite numbers are ignored. Junk in storage reads as an empty list.

## v2.4 Page

`data-testid`s in back-ticks are required (the e2e uses them). Everything from v1's results column (results cards, cut diagram, scene, warnings, steps, leftovers, derived numbers) is unchanged and keeps its test ids.

**No goal chosen** (`data-testid="goal-picker"`): heading, one line of intro, three big cards as buttons with accessible names exactly "Use most of my tarp", "Build to a size", "Pick my own angle", each with a one-line description; under them the My tarps panel. No results are shown.

**A goal chosen**: at the top a line "Goal: {title}" and a link-styled button "change goal" (`data-testid="change-goal"`). Left column: that goal's inputs only, then Units, then the v1 collapsibles (Allowances, Door, Stove, Person and cot) and "Reset to defaults". Right column: goal-specific block, then the v1 results.

- **`most`** inputs: Tarp picker, "Tallest person" (`#person_height`, big units), My tarps panel (collapsible). Right column first shows `data-testid="tarp-options"`: three cards side by side (stacked on narrow screens), each `data-testid="option-biggest-floor" | "option-tallest" | "option-standing"` containing the title, the note, the angle, floor diameter, height, floor area, waste %, a thumbnail (`cutDiagramSvg(optionModel, { compact: true })` at about 180 px wide), and a button with accessible name `Use this: {title}`. "Use this" sets `sector_angle` to the option's angle. The card whose angle equals the current `sector_angle` has `data-selected="true"` and its button reads "Showing". A null option shows "This tarp is too small to stand in at {person height}." and a disabled button. Below the cards the v1 results show the current `sector_angle`. The sector angle slider is not shown in this goal.
- **`size`** inputs: "Height" (`#target_height`) and "Floor width (diameter)" (`#target_diameter`) sliders, "Tallest person", an "Advanced" collapsible holding the v1 "Set" height / sector angle choice with the Sector angle slider, and Fabric width; My tarps panel (collapsible). Right column: the v1 plan block (`teepee-plan`), and inside it, after "Standard tarps that fit", a "Your tarps" list (`data-testid="saved-tarp-checks"`): one line per saved tarp, `{label}: works, {n} % spare` with a button `Use this tarp: {label}`, or `{label}: too small by {x} on the long side and {y} on the short side` (only the sides that are short; lengths via `formatLength(…, 'small')`). With no saved tarps: "Save a tarp under My tarps to check it here." "Use this tarp" (standard, joined or saved) applies `forwardInputsFor` and switches the goal to `angle`.
- **`angle`** inputs: exactly the v1 forward group (Tarp picker, Tarps sewn together, Joined along, Sector angle slider and presets).

**Tarp picker** (replaces v1's "Standard size" select; used in `most` and `angle`): a `SelectField` with id `tarp_choice`, label "Tarp", options in this order: each saved tarp (`value: saved:{id}`, label `My tarp: {label}`), each standard tarp (`value: {tarp.id}`, its label), and `custom` "Other size"; then the "Tarp width" and "Tarp length" number fields (always shown and editable; typing a size that matches no option selects "Other size"). The select shows the first option whose size matches the current inputs within 0.5 mm, saved tarps first.

**My tarps panel** (`data-testid="my-tarps"`): the list of saved tarps (`<li data-testid="saved-tarp">` with label, size and a button `Remove {label}`), "No tarps saved yet." when empty, and an add form: "Label" text input (`#tarp_label`), "Width" (`#new_tarp_width`) and "Length" (`#new_tarp_length`) in big units, and a button "Save tarp" (disabled until both sizes are positive). In goals `most` and `angle` a second button "Save the tarp above" saves the current `tarp_width × tarp_length` with the typed label.

**Routing**: `App.tsx`'s `routeFromHash` ignores anything from `?` on, so `#/teepee?goal=size` opens the page; the page reads and writes the `goal` parameter with `history.replaceState` and listens for `hashchange`.

## v2.5 Tests

- Unit: `goals.test.ts` (literal cases above); compact diagram has no `<text>`; state hooks (goal persistence and patches, saved tarps add / remove / persistence / junk); page tests for each goal flow, option cards showing the literal numbers `14.1 ft`, `9.84 ft`, `13.94 ft` and `39.7 %`, `50.9 %`, `30.9 %`, "Use this", the saved-tarp check lines (`works, 58.6 % spare`, `too small by 49.49 in on the long side`), deep link and "change goal".
- E2E (`e2e/teepee.spec.ts`, rewritten): the picker and each card's flow; option cards and "Use this" loading the results and the scene; build-to-size with a saved tarp check and "Use this tarp"; my-own-angle (the v1 forward checks, including overlap 0 textbook numbers); saved tarps, goal and tallest person surviving a reload; a `?goal=` deep link; scene and diagram checks as in v1; screenshots of the picker and each goal.
