# Spec 08 — Kit builder page component

Task: Feature 2 user interface (a self-contained page; the route comes in spec 09)
Depends: 03, 06, 07
Verify: src/components/kit/__tests__/KitPage.test.tsx
Requires: src/components/kit/KitPage.tsx project/specs/reports/08.md

## Goal

One React component, `KitPage` (named export, no props), that lets the owner build a kit from saved project files,
see the merged shopping list, the fabric to buy (with a marker preview and downloads), and the weight from densities
typed in, and save or reopen the kit as one JSON file. No project hooks, no router, no shared components.

## Read

- `project/specs/README.md`: all shared names for specs 03-07 (binding).
- `src/lib/kit/*.ts` and `src/lib/marker/*.ts` (read only).
- `src/components/layout/AppHeader.tsx` (how a file is read with `FileReader`), `src/utils/download.ts`,
  `src/components/__tests__/export-matrix.test.tsx` (download mocking), `src/components/ui/` (existing small
  primitives you may use; plain HTML elements are fine too) and the look of one existing page for class names
  (Tailwind classes are used; match, do not invent a design system).

## Allowed files

- `src/components/kit/KitPage.tsx`
- `src/components/kit/__tests__/KitPage.test.tsx`
- `project/specs/reports/08.md`

## Behaviour and exact accessible names (tests rely on these strings)

State is local `useState` only (nothing persisted in `localStorage`): `kit` (from `makeEmptyKit('My kit')`),
`error` (string or null), the width choice and the custom width text. Derived each render with `useMemo`:
`resolveKit`, `buildShoppingList`, `planKit`, `computeKitWeight`.

- Heading `Kit builder` (h1), an editable kit name input (`aria-label="Kit name"`), and intro text
  `Add saved project files (Save Project from a generator page) to plan fabric, webbing and hardware for a whole kit.`
  when the kit has no members.
- `<input type="file" multiple accept=".json,application/json" data-testid="kit-add-input" aria-label="Add project files">`:
  for each chosen file read the text with `FileReader`, call `addMember` in order; the first failure sets `error` to
  `<file name>: <message>` and files not yet added still get tried; successes are kept.
- `<input type="file" accept=".json,application/json" data-testid="kit-open-input" aria-label="Open kit file">`:
  `parseKit`; success replaces the kit and clears the error; failure sets `error`.
- Button `Save kit`: `downloadTextFile(`${slug(kit.name)}.kit.json`, serializeKit(kit), 'application/json')`, where
  `slug` lowercases and replaces runs of non-alphanumerics with `-` (empty becomes `kit`).
- An error is shown in an element with `role="alert"`.
- Members: a list, each row `data-testid="kit-member-<id>"` showing the label and generator title, a number input
  `aria-label="Quantity for <label>"` (min 1, max 99; invalid or empty input is ignored), and a button
  `aria-label="Remove <label>"`.
- If `resolveKit` fails, show its errors in a `role="alert"` and skip everything below.
- Fabric width: `<select aria-label="Fabric width">` with options `54 in`, `58 in`, `60 in`, `Custom` (values
  `54`, `58`, `60`, `custom`; default `58`); with Custom, a number input `aria-label="Custom width (inches)"`.
  The width in mm is the preset's `widthMm` or `inches * 25.4`; a non-positive or empty custom value shows the
  text `Enter a width` instead of the fabric section.
- Nap: for each fabric material id in the plan a checkbox `aria-label="Nap: <materialId>"` that toggles the id in
  `kit.napMaterialIds`.
- Section heading `Shopping list` (h2): three tables (Fabric area per material in m2; Strips by material and width
  with total metres and yards and cut count, Velcro included; Hardware with counts), then a button
  `Download shopping list CSV` (`shoppingListCsv`, mime `text/csv`, file `<slug>-shopping.csv`).
- Section heading `Fabric to buy` (h2): a table with one row per plan material (material, width mm, length m, yards,
  buy yd to 3 decimals, utilisation %) and per strip row; the plan's warnings listed; per material a
  `<div data-testid="kit-marker-<materialId>">` holding `markerToSvg(marker)` (set with
  `dangerouslySetInnerHTML`; safe because `markerToSvg` escapes text) and a button
  `Download marker SVG for <materialId>` (mime `image/svg+xml`, file `<slug>-<materialId>-marker.svg`); a button
  `Download buy report (CSV)` using `buyReportCsv(plan)`; a caption stating that nesting is a heuristic and
  utilisation is by bounding box.
- Section heading `Weight` (h2): one number input per weight line, `aria-label="Density for <densityKey>"`, with
  the unit shown beside it (`g/m2` for fabric, `g/m` for strips); empty means unknown; a positive number is
  stored in `kit.densities.fabricGsm` / `stripGPerM` under the key, and clearing or typing an invalid value removes
  the key. `<span data-testid="kit-weight-total">` shows `<totalG to 1 decimal> g` when at least one line is known
  and `-` otherwise; `<span data-testid="kit-weight-status">` shows `Complete` or
  `Incomplete: missing <comma-separated keys>`; the weight `note` and the hardware-excluded sentence
  (`Hardware not included: N items`) are shown. No density input is ever pre-filled.
- Changing quantity, width, nap or densities updates `kit.updatedAt` only through the spec 04 helpers or a
  direct `{ ...kit, ... }` copy (the page may set `updatedAt` itself).

## Tests (`src/components/kit/__tests__/KitPage.test.tsx`; default jsdom)

Mock downloads as in the preamble recipe. Use real default project JSON (`makeDefaultSlingProject`,
`makeDefaultMicroRigProject`, `makeDefaultCircleSkirtProject`) wrapped in `new File([json], 'name.json',
{ type: 'application/json' })`, uploaded with `fireEvent.change(input, { target: { files: [file] } })`, then
`await screen.findBy...` / `waitFor` (the `FileReader` is asynchronous). The width select is changed with
`fireEvent.change(select, { target: { value: '60' } })`. Name each `test_NN_...`.

1. `test_01_empty_state`: heading `Kit builder`, the intro text, no `Shopping list` heading, no alert.
2. `test_02_add_project`: adding the default sling shows `kit-member-m1` containing `My Sling`, a `Shopping list`
   heading and a `Fabric to buy` heading.
3. `test_03_two_projects_merged`: adding sling and micro rig shows two members; the Hardware table has exactly as many
   body rows as `buildShoppingList(resolved members).hardware.length` computed in the test from the same kit.
4. `test_04_quantity`: setting `Quantity for My Sling` to 2 changes the first hardware row's quantity cell to twice
   its previous text (use the sling alone; skip this test's assertion with a recorded reason only if the sling's
   default hardware list is empty, and then use the first strip row's length instead).
5. `test_05_remove`: `Remove My Sling` removes the row and returns the empty state.
6. `test_06_invalid_file`: a file containing `nope` shows an alert containing `not valid JSON` and the file name,
   and no member row.
7. `test_07_unsupported_generator`: the default circle-skirt project shows an alert containing
   `not supported in kits`; adding it together with the sling in one change event still adds the sling.
8. `test_08_width_changes_plan`: with the sling, choosing `60 in` makes the Fabric to buy table's first length cell
   equal `plan` length computed by `planKit(kit, { widthMm: 1524 })` formatted as the page formats it (`toFixed(2)`
   metres); choosing Custom with `70` is accepted (the table appears), `0` shows `Enter a width`.
9. `test_09_weight_never_defaulted`: before typing anything, `kit-weight-total` is `-`, status starts with
   `Incomplete`, and every `Density for ...` input has value `''`; after typing 1 into every density input the
   status is `Complete` and the total equals `computeKitWeight` for the same densities (compare numbers to one
   decimal); typing `0` or `abc` into one removes it (status Incomplete again).
10. `test_10_save_open_and_downloads`: `Save kit` calls `downloadTextFile` with a name ending `.kit.json`,
    content that `parseKit` accepts with the member present, mime `application/json`; opening that content in a
    fresh render through `kit-open-input` restores the member; `Download marker SVG for <first material>` calls
    `downloadTextFile` with mime `image/svg+xml` and content starting `<svg`; `Download shopping list CSV` and
    `Download buy report (CSV)` call it with `text/csv`.

## Acceptance

- Verify path passes; `tsc --noEmit` clean; every numbered test exists.
- No file outside Allowed files changed (no edits to `src/app`, `src/components/shared`, `src/components/ui`).
- Report "Not verified": no browser, no real print, no real file picker (jsdom only).
- Report "Roadmap text": the kit builder page (add project files, merged shopping list, marker preview and
  downloads, weight from entered densities, save and open the kit file) exists as a component; the route is spec 09.
