# Spec 04 — Kit file, validation and generator adapters

Task: Feature 2, the kit as one JSON file and the way to rebuild its members
Depends: none
Verify: src/lib/kit/__tests__/kitFile.test.ts
Requires: src/lib/kit/types.ts src/lib/kit/file.ts src/lib/kit/adapters.ts src/lib/kit/resolve.ts project/specs/reports/04.md

## Goal

A kit groups several saved project files. This spec defines the kit file (one JSON), parses and validates it
strictly, adds and removes members, and rebuilds every member's pieces and hardware by calling its generator.
It does not pack, count or weigh anything.

## Read

- `project/specs/README.md`: "Shared binding names" for spec 04 (binding) and "Conventions" (supported
  generators).
- `src/export/projectEnvelopeIO.ts` (`KNOWN_SCHEMA_VERSIONS`, `generatorTitle`), `src/state/useSlingProject.ts`
  (what a saved project looks like), `src/utils/isPlainObject.ts`.
- Each supported generator's `index.ts` / `types.ts` for `buildPattern` and its result: `micro-rig`, `sling`,
  `organizer`, `fanny-pack`, `clamshell-pack`, `plate-carrier`, `lbv`, `padded-strap` (result
  `{ ok: true, value: { pieces, hardware, ... } } | { ok: false, errors }`) and `mag-pouch` (result
  `{ pattern, bom, ... }`; pieces are `result.pattern.pieces`, hardware is `result.bom.hardware`, each with
  `id, name, quantity, notes?`). Search for each real export name; record the real locations in the report.

## Allowed files

- `src/lib/kit/types.ts`, `src/lib/kit/file.ts`, `src/lib/kit/adapters.ts`, `src/lib/kit/resolve.ts`
- `src/lib/kit/__tests__/kitFile.test.ts`
- `project/specs/reports/04.md`

## Behaviour

`types.ts` and `file.ts` follow the README signatures. Details:

- `makeEmptyKit(name, now = new Date().toISOString())` gives `{ schemaVersion: 1, kind: 'stitchsmith-kit', name,
  createdAt: now, updatedAt: now, members: [], densities: { fabricGsm: {}, stripGPerM: {} } }`.
- `serializeKit` is `JSON.stringify(kit, null, 2)`.
- `parseKit(text)` returns `{ ok: false, error }` (never throws) with these messages (tests match with
  `toContain`): not JSON: `not valid JSON`; not an object or `kind` is not `stitchsmith-kit`: `not a StitchSmith
  kit file`; `schemaVersion` greater than 1: `newer than this version`; other bad `schemaVersion`: `unsupported
  schemaVersion`; `name` not a string: `name must be text`; `members` not an array: `members must be a list`;
  per member (message starts `member <index+1>:`): `id` missing or not a non-empty string, `label` not a string,
  `quantity` not an integer from 1 to 99 (`quantity must be a whole number from 1 to 99`), `project` not an object,
  `project.generatorId` not a string, `project.schemaVersion` not a finite number, `project.inputs` not a plain
  object; duplicate member ids (`duplicate member id <id>`); densities: `densities.fabricGsm` and
  `densities.stripGPerM` must be plain objects whose every value is a finite number greater than 0 (message
  `density for <key> must be a number greater than 0`); `fabricWidthMm`, when present, a finite number greater
  than 0 (`fabricWidthMm must be a number greater than 0`); `napMaterialIds`, when present, an array of strings.
  A missing `densities` is an error (`densities is required`): do not default it. Unknown extra top-level
  fields are dropped. The parsed kit is a fresh object.
- `addMember(kit, projectJsonText, now)`: parse the text as JSON (`not valid JSON`); require a plain object with
  string `generatorId`, finite `schemaVersion`, plain-object `inputs` (`not a saved StitchSmith project`);
  `generatorId` must be in `KIT_GENERATOR_IDS`, else `<generatorTitle(id)> projects are not supported in kits yet`
  (and the id appears in the message for unknown ids too); `schemaVersion` must equal
  `KNOWN_SCHEMA_VERSIONS[generatorId]`, else `<title> project file has schemaVersion X; this version expects Y`.
  On success append a member: `id` is `m` followed by one more than the largest numeric suffix among existing
  `m<N>` ids (`m1` for an empty kit), `label` is the project's `projectName` when it is a non-empty string else
  `generatorTitle(id)`, `quantity` 1, `project` = `{ schemaVersion, generatorId, projectName?, inputs }` (the
  `createdAt` and `updatedAt` of the project are dropped). Returns a new kit with `updatedAt = now`; the input
  kit is not mutated.
- `removeMember(kit, id)` and `setMemberQuantity(kit, id, quantity)` return new kits (unknown id: same members;
  an invalid quantity (not an integer 1..99) leaves the kit unchanged).

`adapters.ts`: `KIT_GENERATOR_IDS` (the nine ids of the README "Supported kit generators" line, in that order) and
`buildMember(member): { ok: true; pieces: Piece[]; hardware: KitHardwareItem[] } | { ok: false; error: string }`.
It calls the member's generator with `member.project.inputs`, catching exceptions (mag-pouch throws on `{}`):
the error message is `<label>: could not build <title> (<reason>)` where `<reason>` is the thrown message or the
first build error's message. A build that returns `ok: false` or throws is a failure; warnings are ignored.
Hardware items are mapped to `{ id, name, quantity, notes? }`. Do not edit any generator.

`resolve.ts`: `resolveKit(kit)` builds every member in order, returns `{ ok: true, members }` with
`ResolvedMember`s (`id`, `label`, `quantity`, `generatorId`, `pieces`, `hardware`) or
`{ ok: false, errors }` with one string per failed member (all members are tried).

## Tests (`src/lib/kit/__tests__/kitFile.test.ts`, first line `// @vitest-environment node`)

Real project JSON comes from `makeDefaultSlingProject()`, `makeDefaultMicroRigProject()`,
`makeDefaultMagPouchProject()` and `makeDefaultPaddedStrapProject()` in `src/state/`, passed through
`JSON.stringify`. Name each `test_NN_...`.

1. `test_01_empty_kit`: `makeEmptyKit('Trip', '2026-12-07T00:00:00.000Z')` has the shape above;
   `stripKey('webbing-25', 25)` is `webbing-25|25` and `stripKey('webbing-25', 25.04)` is `webbing-25|25`.
2. `test_02_round_trip`: a kit with the sling and micro-rig members, `fabricWidthMm` 1473.2,
   `napMaterialIds: ['velvet']`, and one density each, `parseKit(serializeKit(kit))` is `ok` and deep-equals `kit`.
3. `test_03_parse_rejects_files`: `'{'`, `'[]'`, `'{"kind":"other"}'`, a kit with `schemaVersion: 2`, one with
   `schemaVersion: 0`, and one with `densities` missing each give `ok: false` with the stated message.
4. `test_04_parse_rejects_members`: quantity `0`, `1.5`, `100`, `'2'`; duplicate member ids; a member without
   `project.inputs`; and a member with an empty id each give `ok: false` with the stated message (one case each).
5. `test_05_parse_rejects_densities`: `fabricGsm: { a: 0 }`, `{ a: -5 }`, `{ a: 'x' }`, `stripGPerM: { 'w|25': null }`,
   and `fabricWidthMm: 0` each give `ok: false` with the stated message. A kit with valid positive densities parses.
6. `test_06_add_real_project`: `addMember(makeEmptyKit('k'), JSON.stringify(makeDefaultSlingProject()))` is `ok`,
   one member `m1`, label `My Sling`, quantity 1, `project.generatorId` `sling`, `project.inputs` deep-equals the
   project's inputs, no `createdAt` on the member's project; adding a second gives `m2`; adding after removing
   `m1` gives `m3`; the original kit object is unchanged.
7. `test_07_add_rejects`: a circle-skirt project (`makeDefaultCircleSkirtProject()` from
   `src/state/useCircleSkirtProject.ts`) gives an error containing `not supported in kits`; the sling project with
   `schemaVersion` changed to 999 gives an error containing `schemaVersion 999`; `'nope'` gives `not valid JSON`;
   `'{"generatorId":"sling"}'` gives `not a saved StitchSmith project`.
8. `test_08_quantity_and_remove`: `setMemberQuantity(kit, 'm1', 3)` sets 3; `0` and `2.5` leave the kit
   unchanged (deep-equal); `removeMember(kit, 'm1')` removes it; an unknown id changes nothing.
9. `test_09_resolve_real_members`: a kit of the default micro-rig, sling and mag-pouch projects resolves `ok`;
   each member has at least one piece and a `hardware` array; every piece has a non-empty `id`; quantities are kept.
10. `test_10_resolve_failure`: a mag-pouch member with `project.inputs` replaced by `{}` (it throws inside the
    generator) gives `ok: false` with one error containing the member's label and `could not build`; a kit with one
    good and one bad member returns exactly one error (the good member does not hide it).
11. `test_11_padded_strap_and_supported_list`: the default padded-strap project resolves with at least one piece;
    `KIT_GENERATOR_IDS` has 9 entries and contains `mag-pouch` and not `circle-skirt`.

## Acceptance

- Verify path passes; `tsc --noEmit` clean; every numbered test exists.
- No generator, state or export file changed.
- Report "Decisions": real export names used for each generator; any generator whose hardware shape needed care.
- Report "Roadmap text": kits are one JSON file of saved project files; nine generators are supported, the rest
  refuse with a clear message.
