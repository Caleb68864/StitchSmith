# Spec 09 — Kit route and landing link

Task: Feature 2 reachable from the app
Depends: 08
Verify: src/app/
Requires: src/app/__tests__/kitRoute.test.tsx project/specs/reports/09.md

## Goal

Make the kit page reachable at `#/kit` with a link from the landing page header, without touching the pattern
registry, the generator switcher or any generator.

## Read

- `src/app/App.tsx` (all of it), `src/app/App.test.tsx` (how App is rendered and how lazy pages are awaited:
  `LAZY_TIMEOUT = 20_000`, `window.history.replaceState(null, '', '#/')`, `vi.spyOn(window, 'confirm')`).
- `src/components/kit/KitPage.tsx` (spec 08; read only).

## Allowed files

- `src/app/App.tsx`
- `src/app/__tests__/kitRoute.test.tsx`
- `project/specs/reports/09.md`

Must not change `patternRegistry.ts`, `GeneratorSwitcher.tsx`, `LandingPage.tsx` or `App.test.tsx`.

## Behaviour

- `type View = 'landing' | 'kit' | PatternEntry['route']`. `routeFromHash('#/kit')` is `'kit'`; every other rule is
  unchanged (unknown hash gives `landing`). `hashFromRoute('kit')` is `#/kit`.
- `VIEW_TITLES.kit` is `StitchSmith — Kit builder` (same em dash the neighbours use).
- `KitPage` is lazy-loaded like the generator pages (`lazy(() => import('../components/kit/KitPage.js').then(m =>
  ({ default: m.KitPage })))`) and rendered when `view === 'kit'`, inside the existing `ErrorBoundary` and `Suspense`.
- Header for the kit view: its own branch (before the generic generator header, because that one passes `view` to
  `GeneratorSwitcher`, which only accepts generator routes): a `StitchSmith` button with
  `aria-label="Back to home"` that sets the view to `landing`, and the text `Kit builder`.
- Landing header (the `view === 'landing'` branch): keep the `StitchSmith` span and add a link
  `<a href="#/kit">Kit builder</a>` at the right; clicking it sets `window.location.hash` through normal link
  behaviour (the existing `hashchange` listener switches the view).
- `openPattern`, the recent-list code and every generator view are unchanged.

## Tests (`src/app/__tests__/kitRoute.test.tsx`, default jsdom)

Follow `App.test.tsx`'s setup (hash reset, `localStorage.clear()`, confirm spy, lazy timeout). Name each `test_NN_...`.

1. `test_01_hash_opens_kit`: with `window.history.replaceState(null, '', '#/kit')` before rendering `<App />`,
   `await screen.findByRole('heading', { name: 'Kit builder' }, { timeout: LAZY_TIMEOUT })`; the text
   `Add saved project files` is present.
2. `test_02_landing_link`: on the landing page a link named `Kit builder` has `href` ending `#/kit`.
3. `test_03_link_navigates`: clicking that link (set `window.location.hash = '#/kit'` and dispatch `hashchange`
   if jsdom does not fire it on a link click) shows the kit page heading.
4. `test_04_back_home`: from the kit view, clicking `Back to home` shows the landing page again (the landing
   heading or the `Kit builder` link is present and the kit heading is gone).
5. `test_05_title`: on the kit view `document.title` is `StitchSmith — Kit builder`.
6. `test_06_unknown_hash_still_landing`: `#/nonsense` renders the landing page, not the kit page.
7. `test_07_generator_route_unchanged`: `#/sling` (any existing generator hash) still renders a generator page: the
   header shows the generator switcher (`aria-label` or role used by `GeneratorSwitcher`; read its source) and no
   `Kit builder` heading.

## Acceptance

- `node_modules/.bin/vitest run --reporter=dot --cache=false src/app/` passes (this includes the existing
  `App.test.tsx` and `patternRegistry.test.ts`, all unmodified); `tsc --noEmit` clean.
- No file outside Allowed files changed. `PATTERNS` is unchanged (the kit page is not a pattern).
- Report "Roadmap text": the kit builder is at `#/kit` with a link on the landing header.
