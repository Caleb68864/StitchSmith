import { test, expect, type Page } from '@playwright/test';
import path from 'node:path';
import fs from 'node:fs';

/**
 * The two-deep Mag Pouch card. A one-deep .308 pleated card is seeded, the
 * "Cells deep" select goes to 2, and the page is checked for the stacked
 * settings, derived numbers, cut list, warnings and assembly steps. Then the
 * two new inputs (back height, wrap allowance) are driven live, survive a
 * reload, and vanish again at one deep. A project that is already two deep
 * runs through the 3D assembly cloth with the same sanity numbers as
 * 3d-assembly.spec.ts. Last, the face PALS toggle (off by default two deep)
 * and a lid over the stacked pair.
 *
 * Set MAGPOUCH_SCREENSHOTS=1 to refresh docs/plans/magpouch-2a-screens/.
 */

const SHOTS = process.env.MAGPOUCH_SCREENSHOTS ? path.resolve('docs/plans/magpouch-2a-screens') : null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

const KEY = 'stitchsmith.mag-pouch.project';
const stamp = { createdAt: '2026-09-11T00:00:00.000Z', updatedAt: '2026-09-11T00:00:00.000Z' };
const baseInputs = {
  magazine: { mode: 'predefined', presetId: 'pmag_308_20', units: 'in' },
  construction: 'pleated_card', cell_count: 2, exposed_percentage: 0.65,
  retention: 'kydex_wedge', attachment: 'pals', drainage: 'open_corner', seamAllowance: 0.375,
};
const oneDeep = { schemaVersion: 3, generatorId: 'mag-pouch', projectName: 'E2E stacked', ...stamp, inputs: baseInputs };
const twoDeep = { ...oneDeep, inputs: { ...baseInputs, cells_deep: 2, retention: 'open_top_bungee' } };
const twoDeepLid = { ...oneDeep, inputs: { ...baseInputs, cells_deep: 2, retention: 'flap_velcro' } };

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  return errors;
}

/** Seed on every load (fine for tests that never reload). */
async function seedAndOpen(page: Page, project: Record<string, unknown>) {
  await page.addInitScript(({ key, project }) => {
    try {
      for (const k of Object.keys(localStorage)) if (k.startsWith('stitchsmith.')) localStorage.removeItem(k);
      localStorage.setItem(key, JSON.stringify(project));
    } catch { /* ignore */ }
  }, { key: KEY, project });
  await page.goto('/');
  await page.getByRole('button', { name: /Open Mag Pouch/i }).click();
  await expect(page.getByTestId('derived-summary')).toBeVisible();
}

/**
 * Seed on the first load only, so a reload keeps what the test saved. A plain
 * goto/evaluate/goto does not work here: the app rewrites its own project key
 * as the first page unloads, clobbering the seed. A sessionStorage flag (which
 * survives reload within the tab) gates the init script instead.
 */
async function seedOnceAndOpen(page: Page, project: Record<string, unknown>) {
  await page.addInitScript(({ key, project }) => {
    try {
      if (sessionStorage.getItem('e2e-seeded')) return;
      sessionStorage.setItem('e2e-seeded', '1');
      for (const k of Object.keys(localStorage)) if (k.startsWith('stitchsmith.')) localStorage.removeItem(k);
      localStorage.setItem(key, JSON.stringify(project));
    } catch { /* ignore */ }
  }, { key: KEY, project });
  await page.goto('/');
  await page.getByRole('button', { name: /Open Mag Pouch/i }).click();
  await expect(page.getByTestId('derived-summary')).toBeVisible();
}

async function expandWarnings(page: Page) {
  const panel = page.getByTestId('warnings-panel');
  const showAll = panel.getByRole('button', { name: 'Show all' });
  if (await showAll.count()) await showAll.click();
  return panel;
}

/** The cut-pieces row whose name cell is exactly `name` (a BOM notes row also quotes every name, so hasText would match two). */
const cutRow = (page: Page, name: string) => page.getByRole('row').filter({ has: page.getByRole('cell', { name, exact: true }) });
const backRow = (page: Page) => cutRow(page, 'Back panel (stacked cells)');

async function finishCloth(page: Page) {
  await page.waitForFunction(() => typeof (window as unknown as { __stitchsmithFoldViewer?: unknown }).__stitchsmithFoldViewer === 'object', null, { timeout: 30_000 });
  await page.evaluate(() => (window as unknown as { __stitchsmithFoldViewer: { finish: () => void } }).__stitchsmithFoldViewer.finish());
  const text = await page.getByTestId('sim-stats').innerText();
  const num = (label: string) => {
    const m = text.match(new RegExp(`${label}\\s*([-\\d.]+)`));
    return m ? parseFloat(m[1]) : NaN;
  };
  return { text, steps: num('Cloth:'), stretch: num('stretch'), seam: num('seam gap'), pen: num('penetration') };
}

test('one deep to two deep: the settings appear and the card is redrawn at the stacked numbers', async ({ page }) => {
  const errors = watchErrors(page);
  await seedAndOpen(page, oneDeep);

  const deep = page.getByLabel('Cells deep');
  await expect(deep).toHaveValue('1');
  await expect(page.getByLabel('Back height above pouch (in)')).toHaveCount(0);
  await expect(page.getByLabel('Wrap allowance (in)')).toHaveCount(0);
  const summary = page.getByTestId('derived-summary');
  await expect(summary).toContainText('Cell span');
  await expect(summary).toContainText('4.5"');

  await deep.selectOption('2');
  // A Kydex wedge is not allowed two deep, so the switch moves retention to bungee.
  // The Retention accordion item is closed by default (only Magazine and Construction start open).
  await page.getByRole('button', { name: 'Retention', exact: true }).click();
  await expect(page.getByLabel('Retention style')).toHaveValue('open_top_bungee');
  await expect(page.getByLabel('Wrap allowance (in)')).toBeVisible();
  await expect(page.getByLabel('Wrap allowance (in)')).toHaveAttribute('placeholder', '0.5 default');
  await expect(page.getByLabel('Back height above pouch (in)')).toBeVisible();
  await expect(page.getByLabel('Back height above pouch (in)')).toHaveAttribute('placeholder', '1 default');
  await expect(page.getByLabel(/Face per cell/)).toHaveCount(0);
  await expect(page.getByLabel('Cell bottom')).toHaveCount(0);
  await expect(page.getByLabel(/Cell span \(in\)/)).toHaveCount(0);
  await expect(page.getByText('Validation errors')).toHaveCount(0);

  for (const t of ['Stacked card, 2 columns × 2 deep', 'Rear cell', '3.4"', 'Front cell mark', '3.9"', 'Stack depth']) {
    await expect(summary).toContainText(t);
  }

  for (const name of ['Back panel (stacked cells)', 'Rear pouch (self-lined, folded at the mouth)', 'Front pouch (one per column, self-lined)', 'Centre divider (folded double)']) {
    await expect(cutRow(page, name)).toHaveCount(1);
  }
  await expect(backRow(page)).toContainText('223.5');
  await expect(backRow(page)).toContainText('171.1');
  await expect(cutRow(page, 'Face (folded double)')).toHaveCount(0);

  const warnings = await expandWarnings(page);
  await expect(warnings).toContainText('[mock-derived] Back height above the pouch defaults to 1"');
  await expect(warnings).toContainText('[mock-derived] Wrap allowance defaults to 0.5"');
  await expect(page.locator('body')).not.toContainText('still DRAWN one magazine deep');

  const stepsBox = page.locator('details').filter({ hasText: 'Assembly Instructions' });
  await stepsBox.evaluate((d) => { (d as HTMLDetailsElement).open = true; });
  await expect(stepsBox).toContainText('Sew the rear pouch to the back');
  await expect(stepsBox).toContainText('Divider and the front pouches');

  if (SHOTS) {
    // One viewport: settings, the drawn pieces and the warnings. Then the settings column on its own.
    await page.getByRole('tab', { name: 'Pattern' }).click();
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(SHOTS, 'stacked-card.png') });
    await page.screenshot({ path: path.join(SHOTS, 'stacked-settings.png'), clip: { x: 0, y: 0, width: 330, height: 1200 } });
  }
  expect(errors, 'no page errors').toEqual([]);
});

test('back height and wrap are live inputs', async ({ page }) => {
  const errors = watchErrors(page);
  await seedOnceAndOpen(page, oneDeep);
  await page.getByLabel('Cells deep').selectOption('2');
  const back = page.getByLabel('Back height above pouch (in)');
  const wrap = page.getByLabel('Wrap allowance (in)');

  await back.fill('2');
  await expect(backRow(page)).toContainText('196.5');
  const warnings = await expandWarnings(page);
  await expect(warnings.locator('li').filter({ hasText: 'is set to 2"' })).toContainText('[mock-derived]');

  await wrap.fill('0.75');
  await expect(page.getByTestId('derived-summary')).toContainText('4.15"');
  await expect(page.getByTestId('warnings-panel')).not.toContainText('Wrap allowance defaults to');

  await back.fill('13');
  await expect(page.locator('#back-height-above-pouch-error')).toContainText('between 0 and 12');
  await back.fill('2');
  await expect(page.locator('#back-height-above-pouch-error')).toHaveCount(0);
  await expect(backRow(page)).toContainText('196.5');

  await page.reload();
  // The app reopens on the Mag Pouch page after a reload (no landing page).
  await expect(page.getByLabel('Cells deep')).toHaveValue('2');
  await expect(page.getByLabel('Back height above pouch (in)')).toHaveValue('2');

  await page.getByLabel('Cells deep').selectOption('1');
  await expect(page.getByLabel('Back height above pouch (in)')).toHaveCount(0);
  await expect(page.getByLabel('Wrap allowance (in)')).toHaveCount(0);
  await expect(cutRow(page, 'Face (folded double)')).toHaveCount(1);
  await expect(page.getByTestId('derived-summary')).toContainText('Cell span');
  expect(errors, 'no page errors').toEqual([]);
});

test('3D assembly of the stacked card', async ({ page }) => {
  const errors = watchErrors(page);
  await seedAndOpen(page, twoDeep);
  const tab = page.getByRole('tab', { name: '3D assembly' });
  await expect(tab).toBeEnabled();
  await tab.click();
  const preview = page.getByTestId('fold-preview-3d');
  await expect(preview).toBeVisible();
  await expect(preview.locator('canvas')).toHaveCount(1, { timeout: 30_000 });
  await expect(preview).not.toContainText('needs WebGL');
  await expect(preview).toContainText('sewn and relaxed');

  const stats = await finishCloth(page);
  // Screenshot before the numeric asserts so a miss still leaves the picture to look at.
  if (SHOTS) {
    await page.waitForTimeout(600);
    await preview.screenshot({ path: path.join(SHOTS, 'stacked-3d.png') });
  }

  expect(stats.steps, stats.text).toBeGreaterThanOrEqual(140);
  expect(stats.pen, stats.text).toBeLessThan(1.2);
  expect(stats.seam, stats.text).toBeLessThan(3);
  expect(stats.stretch, stats.text).toBeLessThan(70);

  await preview.getByLabel(/simulate/i).uncheck();
  await expect(page.getByTestId('fit-report')).toBeVisible();
  await expect(page.getByTestId('fit-report')).toContainText('clearance');
  expect(errors, 'no page errors').toEqual([]);
});

test('face PALS bars are an option two deep, off by default', async ({ page }) => {
  const errors = watchErrors(page);
  await seedAndOpen(page, twoDeep);
  const bars = page.getByLabel(/Face PALS bars on the front pouches/);
  await expect(bars).not.toBeChecked();
  await expect(bars).toBeEnabled();
  const barRow = cutRow(page, 'Face PALS bar (1" webbing)');
  await expect(barRow).toHaveCount(0);
  const stepsBox = page.locator('details').filter({ hasText: 'Assembly Instructions' });
  await stepsBox.evaluate((d) => { (d as HTMLDetailsElement).open = true; });
  await expect(stepsBox).toContainText('both cords on the bridge at the divider');

  await bars.check();
  await expect(barRow).toHaveCount(1);
  // Three bars on each of the two front pouches.
  await expect(barRow.getByRole('cell').nth(3)).toHaveText('6');
  await expect(stepsBox).toContainText('the front cord through the face PALS');
  if (SHOTS) {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(SHOTS, 'stacked-face-pals.png') });
  }
  await bars.uncheck();
  await expect(barRow).toHaveCount(0);
  expect(errors, 'no page errors').toEqual([]);
});

test('a lid over the stacked pair', async ({ page }) => {
  const errors = watchErrors(page);
  await seedAndOpen(page, twoDeepLid);
  await expect(page.getByText('Validation errors')).toHaveCount(0);
  await page.getByRole('button', { name: 'Retention', exact: true }).click();
  await expect(page.getByLabel('Retention style')).toHaveValue('flap_velcro');
  await expect(page.getByLabel('Retention style').locator('option[value="kydex_wedge"]')).toBeDisabled();

  // Lid = 1.0125 up + 2.325 across both magazines + 2.0125 down + 2.5 lap + 1.5 pull channel = 9.35".
  const summary = page.getByTestId('derived-summary');
  await expect(summary).toContainText('Lid length');
  await expect(summary).toContainText('9.35"');
  const back = cutRow(page, 'Back panel + lid (stacked cells)');
  await expect(back).toHaveCount(1);
  await expect(back).toContainText('223.5');
  await expect(back).toContainText('408.6');
  await expect(cutRow(page, 'Lid hook strip')).toHaveCount(1);
  await expect(cutRow(page, 'Bungee cord')).toHaveCount(0);
  const warnings = await expandWarnings(page);
  await expect(warnings).toContainText('[mock-derived] Lid length 9.35"');
  const stepsBox = page.locator('details').filter({ hasText: 'Assembly Instructions' });
  await stepsBox.evaluate((d) => { (d as HTMLDetailsElement).open = true; });
  await expect(stepsBox).toContainText('Fold the lid over both magazines and fit its closure');
  if (SHOTS) {
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(SHOTS, 'stacked-lid-card.png') });
  }

  await page.getByRole('tab', { name: '3D assembly' }).click();
  const preview = page.getByTestId('fold-preview-3d');
  await expect(preview.locator('canvas')).toHaveCount(1, { timeout: 30_000 });
  await expect(preview).toContainText('sewn and relaxed');
  const stats = await finishCloth(page);
  if (SHOTS) {
    await page.waitForTimeout(600);
    await preview.screenshot({ path: path.join(SHOTS, 'stacked-lid-3d.png') });
  }
  expect(stats.steps, stats.text).toBeGreaterThanOrEqual(140);
  expect(stats.pen, stats.text).toBeLessThan(1.2);
  expect(stats.seam, stats.text).toBeLessThan(3);
  expect(stats.stretch, stats.text).toBeLessThan(70);
  expect(errors, 'no page errors').toEqual([]);
});
