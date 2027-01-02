# StitchSmith

A browser-based **parametric sewing pattern generator**. Pick a project, type in your dimensions, check the result in 3D, and export a print-ready pattern with every cut line, fold, hem and seam drawn to scale.

Everything runs locally in your browser. No accounts, no servers, no telemetry, and it works offline after the first load.

---

## What it makes

Twenty-two generators, grouped the way the app groups them.

**Pouches**

| Generator | What it produces |
| --- | --- |
| Mag Pouch | Folded-T single pouch or the SOE pleated card, 1–8 cells, one or two magazines deep (stacked cells), PALS-grid spans, lids with a pull channel (sewn or removable on a Velcro loop field), cradle or pleated bottoms |
| Zip Pouch | Boxed corners, cross-bottom, gusset strip or multi-panel construction |
| Tactical Organizer | Pen and notebook organizer: hems marked at double, bellows side folds, split hook Velcro |

**Packs and bags**

| Generator | What it produces |
| --- | --- |
| Tool Roll | A pocket sized to each tool, with flap, ties and tiled print sheets |
| Tri-Zip Backpack | Modular tri-zip pack with padded straps, top panel, hip belt and a hardware BOM |
| Roll-Top Stuff Sack | Ultralight roll-top with french seams and boxed corners |
| Book Cover | Fabric cover with presets, flaps, closures, card slots and a tactical variant |
| Fanny Pack | Lid-drop tuning, drawbridge cord limiter, drainage grommets, dual-mode belt |
| Clamshell Pack | Fat clamshell medpack or tool pod: zipper frame hoop, alligator-mouth bottom, PALS fields, bowed handle |

**Rigs and carriers**

| Generator | What it produces |
| --- | --- |
| Micro Rig | Panel-as-pocket chest rig with pleated or stacked mag cells, side PALS, dangler field |
| Plate Carrier | Panels cut from the plate outline (SAPI, shooter, swimmer), cummerbund, shoulder straps, loop or PALS face |
| Modular LBV | Three zippered panel pockets, 1.5" PALS rows, 24" verticals, snap belt loops, drag handle |

**Straps and slings**

| Generator | What it produces |
| --- | --- |
| Padded Strap | Pack strap pair, the H-harness or the LBV shoulder set, checked on a torso form. Cut lengths include the hardware folds; the tail can end in a folded stop |
| Padded Sling | Padded two-point rifle sling: turned tube, foam setback, webbing tuck rule |

**Shelter and sleep**

| Generator | What it produces |
| --- | --- |
| Tarp | A-frame tarp: two panels on a flat-felled ridge seam (or one panel), catenary cat cuts on the ridge and eaves, hems marked at double, box-X tie-outs with grosgrain loops, a pitch check on a ridgeline. Sewn fabrics only; every number is a placeholder until checked |
| Hammock | Gathered-end hammock: rolled side hems (or the selvedge), channel or whipped ends from the Hem primitive, a derived structural ridgeline and a standing load warning. Sewn fabrics only; every number is a placeholder until checked; no 3D check yet |
| Bivy | Bathtub-floor bivy: one-piece floor with folded tub corners, a wider top arching over it, head and foot gussets cut to the arch (mesh head by default) and a side zipper. Sewn fabrics only; every number is a placeholder until checked; no 3D check yet |
| Top Quilt | Tapered top quilt: shell and liner with baffled or sewn-through chambers, a shell differential, the fill weight per chamber (loft, fill power, overstuff) and a sewn or zipped footbox. Sewn fabrics only; every number is a placeholder until checked; no 3D check yet |

**Apparel**

| Generator | What it produces |
| --- | --- |
| Wind Shirt | A pullover with set-in sleeves drafted from your measurements (bodice and sleeve blocks, the sleeve cap solved against the armhole), quarter zip, bound neck, elastic cuffs. Measurements are your inputs; the defaults are an example body, not a size chart |
| Beanie | A crown of gores developed from a dome (head circumference + ease, crown height) with a folded cuff or a hem. Measurements are your inputs; the defaults are placeholders; no 3D check yet |
| Gaiters | Hiking gaiters: a tapered tube developed flat from calf to boot, hook-and-loop or zipper front, elastic top channel, a bottom hem that drops over the laces, instep strap and lace hook. Every number is a starting point until measured; no 3D check yet |
| Circle Skirt | Quarter to double circle, waistband and closure options |

### Planning tools

| Tool | What it does |
| --- | --- |
| Teepee calculator (`#/teepee`) | A hot-tent tipi cut from a rectangular tarp, in both directions: a tarp size and sector angle give the marking-out (string-compass centre and radius, cut lines, overlap, door and stove-jack marks, leftovers) and the tent it makes; a wanted floor diameter and height give the tarp to buy or the panels to sew. A cut diagram and a 3D scene show a stove and pipe, a standing adult and a cot to scale, each checked against the fabric. Not a pattern generator: nothing is exported but the diagram The page opens on three goals: "Use most of my tarp" (three cut options side by side: biggest floor, tallest, best standing room for your height), "Build to a size" (height and floor width, checked against your saved tarps) and "Pick my own angle". Saved tarps and the last goal are kept in the browser; `#/teepee?goal=most|size|angle` links straight to a goal. |
| Sewing reference (`#/reference`) | Searchable how-to for gear sewing: stitch length, box-X sewing order (with a diagram) and bar tack sizes, strap ends and cut length, buckle tabs, webbing and thread tables, thread tension by picture, Velcro, grommets, patches, cord loops and a machine trouble chart. Each fact cites its source and page: the free FAA Parachute Rigger Handbook, two US Army repair manuals (TM 4-42.21, TM 10-8400-201-23&P) and a US Navy training manual. Army figures are for cotton duck, cotton webbing and clothing, and are labelled so. Includes strap, buckle tab, patch (nylon, canvas or clothing) and cord loop calculators. Construction steps in every generator link to the topics they use |
| Learn to sew (`#/learn`) | Ten practice pieces, easiest first, for a beginner or a parent teaching a child: what to cut, how to sew it and a tick-off pass check for each, with measurements from a 1976 US Army fabric repair course cited by PDF page. Ticks are kept in the browser, with a reset. Prints one step per page. Not an official course; who each step suits, the safety note and the suggested first projects are ours |

---

## Where the numbers come from

Most of the tactical patterns are reconciled from a research vault of build videos and notes rather than invented. The rules that survive in code carry the note that justifies them, and the conventions are written down in `CLAUDE.md`:

- Seam allowance is either added by the engine to finished-size pieces, or baked into cut sizes with an explicit zero on every edge. One convention per generator, never mixed.
- Hems are single-fold and marked at double the depth, so a cut size already includes them.
- The PALS column pitch of 1.5" is immutable; an off-grid span earns a warning, because it is a tested failure rather than a style choice.
- A number the source marks as unknown becomes an input with a "measure and confirm" warning, never a hard default presented as fact.

---

## The 3D check

Every generator ships an assembly definition, so the app can fold the flat pattern and sew it up before you cut fabric.

- The **fold engine** splits each piece at its fold lines and hinges the regions at the angles the construction implies.
- The **cloth engine** is a position-based dynamics solver: seams pull matched stitch lines together, creases remember the rigid fold, foam and webbing stay stiff, layers collide, and gravity hangs the result. Bodies and contents are solids the cloth wraps around, including a torso form for straps and carriers.
- The check has caught real pattern faults: a lid two exposed-heights too short, boxed corners that ate the panel width, a gusseted front wider than its back, and a pack with nothing closing the top.

Open the **3D assembly** tab on any generator page to see it.

---

## Exports

SVG (whole pattern, or one cut sheet per material), PDF, DXF, tiled printable HTML with crop marks and a scale-check square, a cut list with strip-stock lengths as CSV, step-by-step instructions, and the project itself as JSON for backup or sharing.

> **Print at 100%.** Never "fit to page". Every tile carries a 50 mm scale-check square. Measure it before you cut.

---

## Getting started

Node 18+ (20 LTS recommended) and npm 9+.

```bash
npm install
npm run dev          # http://localhost:5273
```

| Script | What it does |
| --- | --- |
| `npm run dev` | Dev server on port 5273 |
| `npm run build` | Type-check and build a static bundle into `dist/` |
| `npm run preview` | Serve the built bundle |
| `npm run typecheck` | TypeScript, no emit |
| `npm run test` | Vitest in watch mode |
| `npm run test:run` | Vitest once, the way CI runs it |
| `npm run test:e2e` | Playwright: every generator's 3D assembly in a real browser |

---

## Project structure

```
src/
├── app/                    Shell, routing, the pattern registry
├── components/
│   ├── landing/            Landing page, categories, search
│   ├── shared/             Page shell, export panel, warnings, fields, 3D viewer
│   ├── ui/                 shadcn/ui primitives
│   └── <generator>/        One page and settings panel per generator
├── generators/<name>/      types, defaults, inputs, buildPattern, bom, assembly3d
├── lib/
│   ├── pattern-engine/     Graph types, geometry, primitives, exporters
│   ├── pouch-engine/       Pouch constructions and components
│   ├── strap-engine/       Padded straps and harnesses
│   ├── fold-engine/        Flat pattern to folded 3D
│   └── cloth-engine/       Seams, creases, collisions, materials, gravity
├── state/                  One project hook per generator, plus the registry
├── export/                 Project JSON envelope
└── storage/                localStorage persistence
```

Tests live in `__tests__` folders beside the code they cover. End-to-end tests are in `e2e/`.

A new generator supplies the seven files under `src/generators/<name>/`, a state hook, a page, a registry entry and an end-to-end target. `CLAUDE.md` has the conventions it must follow.

---

## Deployment

The build is plain static assets, so any static host works.

- **Cloudflare Pages**: build `npm run build`, output `dist`, no environment variables.
- **GitHub Pages**: publish `dist/` to `gh-pages`. If you serve from a sub-path, set `base` in `vite.config.ts` to match.
- **Anything else**: Netlify, Vercel, S3 with CloudFront, nginx, Caddy.

A service worker caches the app for offline use and updates itself on the next load.

---

## Browsers

Chrome and Edge 100+, Firefox 100+, Safari 16+. The 3D tab needs WebGL and says so when it is unavailable.

---

## Licence

See `LICENSE`.
