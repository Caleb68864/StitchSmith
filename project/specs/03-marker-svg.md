# Spec 03 — Marker SVG and buy report

Task: Feature 1, printable output
Depends: 02
Verify: src/lib/marker/__tests__/svg.test.tsx
Requires: src/lib/marker/svg.ts src/lib/marker/report.ts project/specs/reports/03.md

## Goal

Render one material's marker as a printable SVG (true scale, 1 user unit = 1 mm) and produce the length-to-buy
report as text and CSV. The existing row-wrap exporter stays; this adds a separate output.

## Read

- `project/specs/README.md`: "Shared binding names" for spec 03 and `MaterialMarker`, `MarkerItem`,
  `MarkerPlan`, `StripBuy`; "Conventions" (rotation sign in SVG).
- `src/lib/marker/plan.ts` and `yardage.ts` (spec 02, read only). `src/utils/escapeHtml.ts`.
- `src/lib/pattern-engine/exports/svg.ts` for styling only (stroke colours and fonts); do not import from it
  and do not edit it.

## Allowed files

- `src/lib/marker/svg.ts`, `src/lib/marker/report.ts`
- `src/lib/marker/__tests__/svg.test.tsx` (the `.tsx` extension is deliberate: the file runs in jsdom, the
  default environment, so `DOMParser` exists; it contains no JSX)
- `project/specs/reports/03.md`

## Behaviour

`markerToSvg(marker, { title })` returns a complete SVG string:
- Root `<svg xmlns="http://www.w3.org/2000/svg" width="Wmm" height="Hmm" viewBox="0 0 W H">` where `W` is
  `marker.widthMm` and `H` is `marker.lengthMm`, numbers printed with at most 2 decimals and no trailing zeros
  (`1000`, not `1000.00`). A `<title>` child holds the escaped `options.title ?? marker.materialId`.
- A fabric outline `<rect class="fabric" x="0" y="0" width="W" height="H">` (no fill, thin stroke).
- One `<g class="piece" data-key="KEY" transform="translate(CX CY) rotate(-R)">` per placement, where
  `(CX, CY)` is the centre of the placed footprint (`xMm + wMm/2`, `yMm + hMm/2`) and `R` is `rotationDeg`.
  Inside: `<rect class="cut" x="-w/2" y="-h/2" width="w" height="h">` using the item's unrotated `wMm` and
  `hMm` (so the drawn piece is the true piece, turned), and a `<text>` with the piece name and, if more than one
  instance of that piece exists in the marker, `#instance`. The text is escaped with `escapeHtml`, drawn
  upright (counter-rotate it with `rotate(R)` inside a nested `<g>`) and omitted when it cannot fit
  (name longer than about 0.9 x the footprint's longer side at a 4 mm font size: shorten with an ellipsis to the
  longest prefix that fits, or omit if fewer than 3 characters fit).
- A grain arrow for each item with `grainAngleDeg !== null`: `<path class="grain" ...>` drawn along the marker's
  y axis (grain always runs along the fabric length once placed), centred in the footprint, double-headed.
  For a `nap` item draw `<path class="nap" ...>` instead of (or beside) the grain arrow: a single-headed
  arrow pointing down the page. Piece shapes themselves are bounding rectangles (`class="cut"`), not true outlines.
- Length ticks: a short tick and a number every 100 mm along the left edge (`<g class="ruler">`), for a
  marker no longer than 5 m; for longer ones every 500 mm.
- A caption `<text class="caption">` under the fabric rectangle (extend the viewBox height and `height` by 12 mm for
  it): `<materialId> | <W> mm wide | <lengthM to 2 decimals> m (<lengthYd to 2 decimals> yd) | utilisation <percent to
  0 decimals>%` using `marker.lengthM`, `marker.lengthYd`, `marker.utilisation`. Then the root `viewBox` and
  `height` are `H + 12`. Use a plain ASCII hyphen-free separator exactly as written (` | `).
- An empty marker (no placements): valid SVG with `viewBox="0 0 W 20"`, a `<text class="caption">` reading
  `<materialId> | nothing to cut`.

`buyReportText(plan, title)`: plain text, one line per fabric marker and per strip:
`<materialId>: <widthMm> mm wide, <lengthM:2dp> m (<lengthYd:2dp> yd), buy <buyYd:3dp> yd, utilisation <pct:0dp>%`
for fabric; `<materialId> <widthMm> mm strip: <lengthM:2dp> m (<lengthYd:2dp> yd), buy <buyYd:3dp> yd` for
strips; then each warning on its own line prefixed `WARNING: `; the first line is `title` (default `Fabric to buy`).
End with a line `Utilisation is by bounding box; pieces are packed as rectangles.`

`buyReportCsv(plan)`: RFC 4180 quoting (a local helper that quotes values containing `,`, `"` or newlines).
Header `Material,Type,Width (mm),Length (m),Length (yd),Buy (yd),Utilisation (%)`. Fabric rows:
`<id>,fabric,<widthMm>,<lengthM:3dp>,<lengthYd:3dp>,<buyYd:3dp>,<pct:1dp>`. Strip rows:
`<id>,strip,<widthMm>,<lengthM:3dp>,<lengthYd:3dp>,<buyYd:3dp>,` (utilisation empty). Rows in plan order
(fabric materials, then strips). No trailing newline.

## Tests (`src/lib/marker/__tests__/svg.test.tsx`)

Build markers through `planMarker` with the README worked example (three rectangles, width 1000; the
grain variant has P1 with `{ kind: 'grain', angle: 0 }`), material `cordura-500`. Parse SVG with
`new DOMParser().parseFromString(svg, 'image/svg+xml')`; a parse error shows as a `parsererror` element.
Name each `test_NN_...`.

1. `test_01_well_formed`: the example's SVG parses without `parsererror`; root `width` is `1000mm`; root
   `viewBox` is `0 0 1000 612`; root `height` is `612mm`.
2. `test_02_one_group_per_piece`: three `g.piece` elements, with `data-key` values `s/P1#1`, `s/P2#1`, `s/P3#1`.
3. `test_03_pieces_inside_the_cloth`: for every `g.piece`, the centre from `transform` plus half the footprint
   lies within `[0, 1000] x [0, 600]` (read the placement from the marker, not the string, to know the footprint).
4. `test_04_rotated_piece_is_drawn_true`: grain variant: P1's group `transform` contains `rotate(-90)`, and its
   inner `rect.cut` has `width="600"` and `height="400"` (the unrotated piece), while the placement is 400x600.
5. `test_05_grain_and_nap_marks`: grain variant: exactly one `path.grain` (only P1 has a grain angle); with
   `napMaterialIds: ['cordura-500']` every piece has a `path.nap` and still only one `path.grain`.
6. `test_06_escaping`: a piece named `A<B & "C">` produces an SVG that still parses, and the text content
   contains `A<B & "C">` literally after parsing; the string contains `A&lt;B &amp; &quot;C&quot;&gt;`.
7. `test_07_caption`: `text.caption` content is `cordura-500 | 1000 mm wide | 0.60 m (0.66 yd) | utilisation 100%`.
8. `test_08_empty_marker`: a marker with no placements gives valid SVG whose caption is
   `cordura-500 | nothing to cut` and `viewBox` is `0 0 1000 20`. (Build it by a plan from one piece then
   clone the marker with `placements: []`, `items: []`, `lengthMm: 0`, `utilisation: 0`, or hand-write a minimal
   `MaterialMarker`.)
9. `test_09_csv`: the example plan plus a source with a 25x300 `webbing-25` piece quantity 2 gives lines:
   header, `cordura-500,fabric,1000,0.600,0.656,0.750,100.0`, `webbing-25,strip,25,0.600,0.656,0.750,` (exactly
   these strings). A material id containing a comma (`a,b`) is quoted.
10. `test_10_text`: first line `Fabric to buy`; contains
    `cordura-500: 1000 mm wide, 0.60 m (0.66 yd), buy 0.750 yd, utilisation 100%`; contains
    `webbing-25 25 mm strip: 0.60 m (0.66 yd), buy 0.750 yd`; with a nap piece too wide for the fabric a
    `WARNING: ` line appears; the last line is the bounding-box note.

## Acceptance

- Verify path passes; `tsc --noEmit` clean; every numbered test exists.
- No file outside Allowed files changed; the existing exporter `src/lib/pattern-engine/exports/svg.ts` untouched.
- Report: paste the example marker's SVG (short) under "Tests" so the format is visible.
- Report "Roadmap text": a printable 1:1 marker SVG (rectangles with grain and nap marks) and a text/CSV
  buy report exist; real outlines on the marker are open.
