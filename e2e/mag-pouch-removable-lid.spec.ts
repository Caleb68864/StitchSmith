import { test, expect, type Page } from '@playwright/test';
import path from 'node:path';
import fs from 'node:fs';

/**
 * The removable lid on the Mag Pouch card. A one-deep .308 card with a sewn
 * Velcro lid is seeded; the "Lid style" select goes to removable and the page
 * is checked for the one wide lid, the taller back, the root hook and loop field,
 * the derived back rise and travel, the warning and the steps. The travel input is
 * driven live, the front closure goes to shock cord, and going back to sewn
 * restores the one-piece back. A two-deep card and both 3D views follow.
 *
 * Set MAGPOUCH_SCREENSHOTS=1 to refresh docs/plans/removable-lid-screens/.
 */

const SHOTS = process.env.MAGPOUCH_SCREENSHOTS ? path.resolve('docs/plans/removable-lid-screens') : null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

const KEY = 'stitchsmith.mag-pouch.project';
const stamp = { createdAt: '2026-09-11T00:00:00.000Z', updatedAt: '2026-09-11T00:00:00.000Z' };
const baseInputs = {
  magazine: { mode: 'predefined', presetId: 'pmag_308_20', units: 'in' },
  construction: 'pleated_card', cell_count: 2, exposed_percentage: 0.65,
  retention: 'flap_velcro', attachment: 'pals', drainage: 'open_corner', seamAllowance: 0.375,
};
const sewn = { schemaVersion: 3, generatorId: 'mag-pouch', projectName: 'E2E removable lid', ...stamp, inputs: baseInputs };
const removable = { ...sewn, inputs: { ...baseInputs, lid_style: 'removable' } };
const removableTwoDeep = { ...sewn, inputs: { ...baseInputs, lid_style: 'removable', cells_deep: 2 } };

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  return errors;
}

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

async function expandWarnings(page: Page) {
  const panel = page.getByTestId('warnings-panel');
  const showAll = panel.getByRole('button', { name: 'Show all' });
  if (await showAll.count()) await showAll.click();
  return panel;
}

/** The cut-pieces row whose name cell is exactly `name`. */
const cutRow = (page: Page, name: string) => page.getByRole('row').filter({ has: page.getByRole('cell', { name, exact: true }) });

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

async function shot(page: Page, name: string) {
  if (!SHOTS) return;
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(SHOTS, name) });
}

async function check3d(page: Page, name: string, maxStretch: number) {
  await page.getByRole('tab', { name: '3D assembly' }).click();
  const preview = page.getByTestId('fold-preview-3d');
  await expect(preview.locator('canvas')).toHaveCount(1, { timeout: 30_000 });
  await expect(preview).toContainText('sewn and relaxed');
  const stats = await finishCloth(page);
  if (SHOTS) {
    await page.waitForTimeout(600);
    await preview.screenshot({ path: path.join(SHOTS, name) });
  }
  expect(stats.steps, stats.text).toBeGreaterThanOrEqual(140);
  expect(stats.pen, stats.text).toBeLessThan(1.2);
  expect(stats.seam, stats.text).toBeLessThan(3);
  expect(stats.stretch, stats.text).toBeLessThan(maxStretch);
}

test('sewn to removable and back: the lid becomes its own piece', async ({ page }) => {
  const errors = watchErrors(page);
  await seedAndOpen(page, sewn);
  await page.getByRole('button', { name: 'Retention', exact: true }).click();
  const style = page.getByLabel('Lid style');
  await expect(style).toHaveValue('sewn');
  await expect(page.getByLabel('Lid front closure')).toHaveCount(0);
  // Sewn: back 3.7375 + lid 9.375 + 2 of hem = 15.1125" = 383.9 mm, one piece.
  await expect(cutRow(page, 'Back panel + lid')).toContainText('383.9');
  await expect(cutRow(page, 'Removable lid')).toHaveCount(0);

  await style.selectOption('removable');
  await expect(page.getByText('Validation errors')).toHaveCount(0);
  await expect(page.getByLabel('Lid front closure')).toHaveValue('velcro');
  // The lid length is derived for a removable lid, so its override is hidden.
  await expect(page.locator('#flap-length')).toHaveCount(0);
  // The back stands 6" above the cell tops: 3.7375 + 6 + 2 of hem = 11.7375" = 298.1 mm. ONE lid across both cells:
  // 9" + 2" of hem = 11" = 279.4 mm by 10.3625 + 2 = 12.3625" = 314.0 mm.
  await expect(cutRow(page, 'Back panel + lid')).toHaveCount(0);
  const back = cutRow(page, 'Back panel');
  await expect(back).toContainText('298.1');
  const lid = cutRow(page, 'Removable lid');
  await expect(lid).toContainText('279.4');
  await expect(lid).toContainText('314.0');
  await expect(lid.getByRole('cell').nth(3)).toHaveText('1');
  // ONE continuous loop field across the raised back: 9" = 228.6 mm wide, hook + travel = 6" = 152.4 mm high.
  const loop = cutRow(page, 'Lid root loop field (raised back, above the cells)');
  await expect(loop).toContainText('228.6');
  await expect(loop).toContainText('152.4');
  await expect(loop.getByRole('cell').nth(3)).toHaveText('1');
  const rootHook = cutRow(page, 'Lid root hook strip');
  await expect(rootHook).toHaveCount(1);
  await expect(rootHook).toContainText('228.6');
  await expect(rootHook.getByRole('cell').nth(3)).toHaveText('1');
  // The front Velcro belongs to the lid component, not to the generator's own hook and loop strips.
  await expect(cutRow(page, 'Lid front hook (under the lid tip)')).toHaveCount(1);
  // The lid tip moves with the root, so the front loop is hook + travel, capped by the 3.7375" pouch front: 94.9 mm.
  const frontLoop = cutRow(page, 'Lid front loop field (pouch front)');
  await expect(frontLoop).toHaveCount(1);
  await expect(frontLoop).toContainText('94.9');
  await expect(cutRow(page, 'Lid hook strip')).toHaveCount(0);
  // One deep: PALS rows and mount straps use the whole 9.7375" raised back (4 rows), not the 3.7375" card.
  await expect(page.getByTestId('derived-summary')).toContainText('Back PALS rows4');
  await expect(page.getByTestId('derived-lid-back-rise')).toHaveText('6"');
  await expect(page.getByTestId('derived-lid-travel')).toHaveText('3"');
  await expect(page.getByTestId('derived-lid-root-hook')).toHaveText('3"');
  const warnings = await expandWarnings(page);
  await expect(warnings).toContainText('[mock-derived] Removable lid:');
  await expect(warnings).not.toContainText('cut to');
  await expect(warnings).toContainText('follows only 0.74" of the lid\'s 3" of travel');
  await expect(warnings).toContainText('the magazine is drawn from the front and sides, not from behind');
  const stepsBox = page.locator('details').filter({ hasText: 'Assembly Instructions' });
  await stepsBox.evaluate((d) => { (d as HTMLDetailsElement).open = true; });
  await expect(stepsBox).toContainText('Sew the lid loop field on the raised back');
  await expect(stepsBox).toContainText('Sew the lid loop fields on the pouch front');
  await expect(stepsBox).toContainText('Fit the removable lid');
  await expect(stepsBox).toContainText('0.99" up and 2.01" down');
  await expect(stepsBox).toContainText('Sew one 3" × 3.74" loop field per column on the outside of the outer half of the face');
  // One deep with the face PALS bars on (the default): the loop field and the bars share the face.
  await expect(warnings).toContainText('front loop fields (3" × 3.74" per cell) and the face PALS bars share the face');
  await shot(page, 'removable-lid-card.png');

  // Travel 0: the back stands 3" above the cells (3.7375 + 3 + 2 = 8.7375" = 221.9 mm); the lid is unchanged.
  await page.getByLabel(/Lid travel/).fill('0');
  await expect(back).toContainText('221.9');
  await expect(lid).toContainText('314.0');
  await page.getByLabel(/Lid travel/).fill('7');
  await expect(page.locator('#lid-root-travel-error')).toBeVisible();
  await page.getByLabel(/Lid travel/).fill('3');
  await expect(back).toContainText('298.1');

  // Shock cord front: no pull channel, lid 8.8625 + 2 = 10.8625" = 275.9 mm, cords instead of front Velcro.
  await page.getByLabel('Lid front closure').selectOption('bungee');
  await expect(lid).toContainText('275.9');
  await expect(cutRow(page, 'Lid shock cord')).toHaveCount(1);
  await expect(cutRow(page, 'Lid front hook (under the lid tip)')).toHaveCount(0);
  await expect(cutRow(page, 'Lid front loop field (pouch front)')).toHaveCount(0);
  await expect(await expandWarnings(page)).toContainText('[mock-derived] Lid shock cord closure (one 8" cord loop per column');
  // The cord anchor sits below the lid tip: 3.24" below the mouth, 0.74" below where the tip lands.
  await expect(stepsBox).toContainText('on the column centre 3.24" below the mouth, 0.74" below where the lid tip lands');
  await shot(page, 'removable-lid-shock-cord.png');

  await style.selectOption('sewn');
  await expect(cutRow(page, 'Removable lid')).toHaveCount(0);
  await expect(cutRow(page, 'Back panel + lid')).toContainText('383.9');
  await expect(cutRow(page, 'Lid hook strip')).toHaveCount(1);
  await expect(cutRow(page, 'Lid front hook (under the lid tip)')).toHaveCount(0);
  expect(errors, 'no page errors').toEqual([]);
});

test('3D assembly of the removable lid, one deep', async ({ page }) => {
  const errors = watchErrors(page);
  await seedAndOpen(page, removable);
  await check3d(page, 'removable-lid-3d.png', 40);
  expect(errors, 'no page errors').toEqual([]);
});

test('removable lid over the stacked pair', async ({ page }) => {
  const errors = watchErrors(page);
  await seedAndOpen(page, removableTwoDeep);
  await expect(page.getByText('Validation errors')).toHaveCount(0);
  // The back stands 6" above the pouch: 3.7375 + 6 + 2 = 11.7375" = 298.1 mm by 8.8" = 223.5 mm. ONE lid:
  // 6.8" + 2" = 8.8" = 223.5 mm wide by 11.3375 + 2 = 13.3375" = 338.8 mm.
  await expect(cutRow(page, 'Back panel (stacked cells)')).toContainText('298.1');
  const lid = cutRow(page, 'Removable lid');
  await expect(lid).toContainText('223.5');
  await expect(lid).toContainText('338.8');
  await expect(page.getByTestId('derived-lid-back-rise')).toHaveText('6"');
  await expect(await expandWarnings(page)).not.toContainText('Back height above the pouch defaults');
  await expect(await expandWarnings(page)).toContainText('above the rear magazine top to carry the lid');
  await shot(page, 'removable-lid-stacked-card.png');
  await check3d(page, 'removable-lid-stacked-3d.png', 70);
  expect(errors, 'no page errors').toEqual([]);
});
