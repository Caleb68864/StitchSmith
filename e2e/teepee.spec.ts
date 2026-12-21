import { test, expect, type Page } from '@playwright/test';
import path from 'node:path';

/**
 * The teepee calculator, both directions: a tarp gives the tent, a wanted tent
 * gives the tarp plan; the cut diagram draws and the 3D scene renders through
 * WebGL with the stove, the person and the cot in it.
 *
 * Set TEEPEE_SCREENSHOTS=1 to refresh docs/plans/teepee-screens/.
 */

const SHOTS = process.env.TEEPEE_SCREENSHOTS ? path.resolve('docs/plans/teepee-screens') : null;

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  return errors;
}

async function open(page: Page) {
  await page.addInitScript(() => {
    try {
      for (const k of Object.keys(localStorage)) if (k.startsWith('stitchsmith.')) localStorage.removeItem(k);
    } catch { /* ignore */ }
  });
  await page.goto('/');
  await page.getByRole('link', { name: 'Teepee calculator', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Teepee calculator', level: 1 })).toBeVisible();
}

/** Leading number of a result card such as "13.33 ft (13′ 4″)". */
async function leadingNumber(page: Page, testId: string): Promise<number> {
  const text = await page.getByTestId(testId).innerText();
  const m = text.match(/(-?\d+(?:\.\d+)?)\s*(?:ft|m)\b/);
  if (!m) throw new Error(`no length in ${testId}: ${text}`);
  return parseFloat(m[1]);
}

test('forward: a 16 × 20 ft tarp gives the tent it makes', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  // Type the size rather than trusting the defaults.
  await page.locator('#tarp_width').fill('12');
  await page.locator('#tarp_length').fill('16');
  await page.locator('#tarp_width').fill('16');
  await page.locator('#tarp_length').fill('20');

  // Defaults: 240° with a 6 in overlap at the door seam.
  await expect(page.locator('#sector_angle')).toHaveValue('240');
  await expect(page.getByTestId('result-diameter')).toContainText('13.17 ft');
  await expect(page.getByTestId('result-height')).toContainText('7.52 ft');
  await expect(page.getByTestId('result-sector')).toContainText('237.1');
  await expect(page.getByTestId('result-radius')).toContainText('10 ft');

  await page.locator('#sector_angle').fill('180');
  await expect(page.getByTestId('result-diameter')).toContainText('9.84 ft');
  await expect(page.getByTestId('result-height')).toContainText('8.71 ft');

  // The Far North "whole tarp" cut: 253.7° on 16 × 20.
  await page.getByRole('button', { name: 'Whole tarp' }).click();
  await expect(page.locator('#sector_angle')).toHaveValue('253.7');
  await expect(page.getByTestId('result-diameter')).toContainText('13.94 ft');

  // The slider drives the same number.
  await page.getByLabel('Sector angle slider').fill('200');
  await expect(page.getByTestId('result-diameter')).toContainText('10.95 ft');

  // With no overlap the textbook cones come back: a semicircle is D = R, h = 0.866 R.
  await page.getByRole('button', { name: /^Allowances/ }).click();
  await page.locator('#overlap').fill('0');
  await page.locator('#sector_angle').fill('180');
  await expect(page.getByTestId('result-diameter')).toContainText('10 ft');
  await expect(page.getByTestId('result-height')).toContainText('8.66 ft');
  await expect(page.getByTestId('result-wall-angle')).toContainText('60.0°');
  await page.locator('#sector_angle').fill('240');
  await expect(page.getByTestId('result-diameter')).toContainText('13.33 ft');
  await expect(page.getByTestId('result-height')).toContainText('7.45 ft');
  expect(errors, 'no page errors').toEqual([]);
});

test('reverse: a wanted floor and height give the tarp plan, and a plan opens forward', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  await page.getByRole('button', { name: 'Tent → tarp' }).click();
  await page.locator('#target_diameter').fill('12');
  await page.locator('#target_height').fill('8');

  await expect(page.getByTestId('result-radius')).toContainText('10 ft');
  // 216° closes the cone; the 6 in overlap adds 2.9° to the cut.
  await expect(page.getByTestId('result-sector')).toContainText('218.9');
  await expect(page.getByTestId('result-sector')).toContainText('216');
  await expect(page.getByTestId('result-diameter')).toContainText('12 ft');
  const plan = page.getByTestId('teepee-plan');
  await expect(plan).toContainText('13.33 ft');
  await expect(plan).toContainText('20 ft');
  await expect(plan).toContainText('15 × 20 ft');
  await expect(plan).toContainText('16 × 20 ft');
  await expect(plan).toContainText('gores');
  await expect(plan).toContainText('strips');
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'reverse.png'), fullPage: true });

  // A lower tent needs a wider sector and a different sheet.
  await page.locator('#target_height').fill('6');
  await expect(page.getByTestId('result-sector')).toContainText('257.9');
  await page.locator('#target_height').fill('8');

  await page.getByRole('button', { name: 'Use this tarp: 16 × 20 ft', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Tarp → tent' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#tarp_width')).toHaveValue('16');
  await expect(page.locator('#tarp_length')).toHaveValue('20');
  expect(await leadingNumber(page, 'result-diameter')).toBeGreaterThanOrEqual(12);
  expect(errors, 'no page errors').toEqual([]);
});

test('the 3D scene renders with the stove, the person and the cot', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  const scene = page.getByTestId('teepee-scene');
  await expect(scene.locator('canvas')).toHaveCount(1, { timeout: 30_000 });
  await expect(scene).not.toContainText('needs WebGL');
  for (const name of ['tent', 'stove', 'pipe', 'person', 'cot', 'ground']) {
    await expect(scene).toHaveAttribute('data-objects', new RegExp(`(^|,)${name}(,|$)`));
  }
  const fit = page.getByTestId('teepee-fit');
  await expect(fit).toContainText('Stove: clear by 24.62 in (needs 18 in)');
  await expect(fit).toContainText('Standing circle');

  // The canvas is actually drawing: it is not one flat colour, and it repaints when an object goes.
  const canvas = scene.locator('canvas');
  await page.waitForTimeout(800);
  const all = await canvas.screenshot();
  if (SHOTS) {
    await page.screenshot({ path: path.join(SHOTS, 'forward.png'), fullPage: true });
    await scene.screenshot({ path: path.join(SHOTS, 'scene.png') });
  }
  await scene.getByLabel('person').uncheck();
  await expect(scene).not.toHaveAttribute('data-objects', /person/);
  await page.waitForTimeout(600);
  const noPerson = await canvas.screenshot();
  expect(Buffer.compare(all, noPerson), 'canvas should repaint without the person').not.toBe(0);
  await scene.getByLabel('tent').uncheck();
  await page.waitForTimeout(600);
  const noTent = await canvas.screenshot();
  expect(Buffer.compare(noPerson, noTent), 'canvas should repaint without the tent').not.toBe(0);
  await scene.getByLabel('person').check();
  await scene.getByLabel('tent').check();
  await expect(scene).toHaveAttribute('data-objects', /person/);

  // A stove pushed against the wall fails its clearance and says so.
  await page.getByRole('button', { name: /^Stove/ }).click();
  await page.locator('#stove_offset').fill('60');
  await expect(fit).toContainText(/Stove: (too close|pokes through)/);
  expect(errors, 'no page errors').toEqual([]);
});

test('the cut diagram draws and follows the inputs', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page);
  const diagram = page.getByTestId('teepee-diagram');
  await expect(diagram.locator('svg')).toBeVisible();
  await expect(diagram.locator('[data-part="sheet"]')).toHaveCount(1);
  await expect(diagram.locator('[data-part="sector"]')).toHaveCount(1);
  await expect(diagram.locator('[data-part="apex"]')).toHaveCount(1);
  await expect(diagram.locator('[data-part="door"]')).toHaveCount(1);
  await expect(diagram).toContainText('string R = 10 ft');
  await expect(diagram).toContainText('240.0°');
  const box = await diagram.locator('svg').boundingBox();
  expect(box && box.width > 250 && box.height > 150, 'diagram has a real size').toBeTruthy();
  if (SHOTS) await diagram.screenshot({ path: path.join(SHOTS, 'cut-diagram.png') });

  await page.locator('#tarp_length').fill('24');
  await expect(diagram).toContainText('string R = 10.67 ft');
  await expect(page.getByTestId('teepee-steps').locator('li').first()).toContainText('24 ft');

  // (16 × 24 at 240° is limited by the 16 ft depth: R = 16 / 1.5.)
  // Allowances add their marks.
  await expect(diagram.locator('[data-part="overlap"]')).toHaveCount(1);
  await expect(diagram.locator('[data-part="hem"]')).toHaveCount(0);
  await page.getByRole('button', { name: /^Allowances/ }).click();
  await page.locator('#overlap').fill('0');
  await page.locator('#hem').fill('2');
  await expect(diagram.locator('[data-part="overlap"]')).toHaveCount(0);
  await expect(diagram.locator('[data-part="hem"]')).toHaveCount(1);
  expect(errors, 'no page errors').toEqual([]);
});

test('the calculator is reachable by its link and keeps its inputs across a reload', async ({ page }) => {
  await page.goto('/#/teepee');
  await expect(page.getByRole('heading', { name: 'Teepee calculator', level: 1 })).toBeVisible();
  await page.locator('#sector_angle').fill('200');
  await expect(page.getByTestId('result-diameter')).toContainText('10.95 ft');
  await page.reload();
  await expect(page.locator('#sector_angle')).toHaveValue('200');
  await page.getByRole('button', { name: 'Back to home' }).click();
  await expect(page.getByRole('link', { name: 'Open Teepee calculator' })).toBeVisible();
});
