import { test, expect, type Page } from '@playwright/test';
import path from 'node:path';

/**
 * The teepee calculator: the goal picker and each goal's flow (use most of my
 * tarp, build to a size, pick my own angle), saved tarps, what survives a
 * reload, and the cut diagram and WebGL scene with the stove, person and cot.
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

/** Clear the app's storage once, before the first load only (a reload must keep what the test saved). */
async function freshStart(page: Page, hash = '#/teepee') {
  await page.goto('/');
  await page.evaluate(() => {
    for (const k of Object.keys(localStorage)) if (k.startsWith('stitchsmith.')) localStorage.removeItem(k);
  });
  await page.goto(`/${hash}`);
  await page.reload();
  if (hash.startsWith('#/teepee')) await expect(page.getByRole('heading', { name: 'Teepee calculator', level: 1 })).toBeVisible();
}

/** Leading number of a result card such as "13.33 ft (13′ 4″)". */
async function leadingNumber(page: Page, testId: string): Promise<number> {
  const text = await page.getByTestId(testId).innerText();
  const m = text.match(/(-?\d+(?:\.\d+)?)\s*(?:ft|m)\b/);
  if (!m) throw new Error(`no length in ${testId}: ${text}`);
  return parseFloat(m[1]);
}

async function saveTarp(page: Page, label: string, width: string, length: string) {
  const panel = page.getByTestId('my-tarps');
  await panel.locator('#tarp_label').fill(label);
  await panel.locator('#new_tarp_width').fill(width);
  await panel.locator('#new_tarp_length').fill(length);
  await panel.getByRole('button', { name: 'Save tarp', exact: true }).click();
  await expect(panel.getByTestId('saved-tarp').filter({ hasText: label })).toHaveCount(1);
}

test('the page opens on three goal cards, reachable from the landing page', async ({ page }) => {
  const errors = watchErrors(page);
  await freshStart(page, '#/');
  await page.getByRole('link', { name: 'Teepee calculator', exact: true }).click();
  const picker = page.getByTestId('goal-picker');
  await expect(picker).toBeVisible();
  for (const name of ['Use most of my tarp', 'Build to a size', 'Pick my own angle']) {
    await expect(picker.getByRole('button', { name })).toBeVisible();
  }
  await expect(page.getByTestId('teepee-results')).toHaveCount(0);
  await expect(page.getByTestId('teepee-scene')).toHaveCount(0);
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'goal-picker.png'), fullPage: true });

  await picker.getByRole('button', { name: 'Pick my own angle' }).click();
  await expect(page).toHaveURL(/#\/teepee\?goal=angle$/);
  await expect(page.getByTestId('goal-line')).toContainText('Pick my own angle');
  await page.getByTestId('change-goal').click();
  await expect(page.getByTestId('goal-picker')).toBeVisible();
  await expect(page).toHaveURL(/#\/teepee$/);
  expect(errors, 'no page errors').toEqual([]);
});

test('use most of my tarp: three options for a 16 × 20, and "Use this" loads the results and the scene', async ({ page }) => {
  const errors = watchErrors(page);
  await freshStart(page);
  await page.getByRole('button', { name: 'Use most of my tarp' }).click();
  await expect(page).toHaveURL(/goal=most$/);
  // Only this goal's inputs: no angle slider, no reverse fields.
  await expect(page.locator('#sector_angle')).toHaveCount(0);
  await expect(page.locator('#target_height')).toHaveCount(0);
  await page.locator('#tarp_width').fill('16');
  await page.locator('#tarp_length').fill('20');
  await expect(page.locator('#person_height')).toHaveValue('6');

  const field = (option: string, name: string) => page.getByTestId(`option-${option}`).locator(`[data-field="${name}"]`);
  // 16 × 20 ft, 6 in overlap, 6 ft person.
  await expect(field('biggest-floor', 'angle')).toHaveText('298.0°');
  await expect(field('biggest-floor', 'diameter')).toContainText('14.1 ft');
  await expect(field('biggest-floor', 'height')).toContainText('4.95 ft');
  await expect(field('biggest-floor', 'area')).toHaveText('156.2 sq ft');
  await expect(field('biggest-floor', 'waste')).toHaveText('39.7 %');
  await expect(field('tallest', 'angle')).toHaveText('180.0°');
  await expect(field('tallest', 'diameter')).toContainText('9.84 ft');
  await expect(field('tallest', 'height')).toContainText('8.71 ft');
  await expect(field('tallest', 'area')).toHaveText('76.1 sq ft');
  await expect(field('tallest', 'waste')).toHaveText('50.9 %');
  await expect(field('standing', 'angle')).toHaveText('254.0°');
  await expect(field('standing', 'diameter')).toContainText('13.94 ft');
  await expect(field('standing', 'height')).toContainText('7.16 ft');
  await expect(field('standing', 'area')).toHaveText('152.5 sq ft');
  await expect(field('standing', 'waste')).toHaveText('30.9 %');
  // Each card carries a cut-diagram thumbnail with the sector drawn and no text.
  for (const id of ['biggest-floor', 'tallest', 'standing']) {
    const card = page.getByTestId(`option-${id}`);
    await expect(card.locator('svg [data-part="sector"]')).toHaveCount(1);
    await expect(card.locator('svg text')).toHaveCount(0);
  }
  await expect(page.getByTestId('showing-line')).toContainText('240.0°');

  // "Use this" loads the option into the full results, the diagram and the scene.
  const scene = page.getByTestId('teepee-scene');
  await expect(scene.locator('canvas')).toHaveCount(1, { timeout: 30_000 });
  await page.waitForTimeout(600);
  const before = await scene.locator('canvas').screenshot();
  await page.getByRole('button', { name: 'Use this: Tallest' }).click();
  await expect(page.getByTestId('option-tallest')).toHaveAttribute('data-selected', 'true');
  await expect(page.getByTestId('option-standing')).toHaveAttribute('data-selected', 'false');
  await expect(page.getByTestId('showing-line')).toContainText('Tallest');
  await expect(page.getByTestId('result-diameter')).toContainText('9.84 ft');
  await expect(page.getByTestId('result-height')).toContainText('8.71 ft');
  await expect(page.getByTestId('teepee-diagram')).toContainText('180.0°');
  await page.waitForTimeout(600);
  const after = await scene.locator('canvas').screenshot();
  expect(Buffer.compare(before, after), 'the scene redraws for the chosen option').not.toBe(0);

  await page.getByRole('button', { name: 'Use this: Best standing room' }).click();
  await expect(page.getByTestId('option-standing')).toHaveAttribute('data-selected', 'true');
  await expect(page.getByTestId('result-diameter')).toContainText('13.94 ft');
  await expect(page.getByTestId('result-height')).toContainText('7.16 ft');
  await expect(page.getByTestId('teepee-fit')).toContainText('Standing circle');
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'goal-most.png'), fullPage: true });

  // A taller person needs a narrower cut; a tarp nobody can stand in says so.
  await page.locator('#person_height').fill('7');
  await expect(field('standing', 'angle')).not.toHaveText('254.0°');
  await page.locator('#person_height').fill('6');
  await page.locator('#tarp_width').fill('6');
  await page.locator('#tarp_length').fill('8');
  await expect(page.getByTestId('option-standing')).toContainText('too small to stand in');
  await expect(page.getByRole('button', { name: 'Use this: Best standing room' })).toBeDisabled();
  expect(errors, 'no page errors').toEqual([]);
});

test('build to a size: 7 ft tall and 8 ft wide, checked against my saved tarps', async ({ page }) => {
  const errors = watchErrors(page);
  await freshStart(page);
  // Save two tarps from the picker page first.
  await saveTarp(page, '16x20 brown', '16', '20');
  await saveTarp(page, 'small', '10', '12');
  await page.getByRole('button', { name: 'Build to a size' }).click();
  await expect(page).toHaveURL(/goal=size$/);
  await expect(page.locator('#tarp_width')).toHaveCount(0);
  await page.locator('#target_height').fill('7');
  await page.locator('#target_diameter').fill('8');

  await expect(page.getByTestId('result-diameter')).toContainText('8 ft');
  await expect(page.getByTestId('result-height')).toContainText('7 ft');
  await expect(page.getByTestId('result-radius')).toContainText('8.06 ft');
  await expect(page.getByTestId('result-sector')).toContainText('182.2');
  const plan = page.getByTestId('teepee-plan');
  await expect(plan).toContainText('8.21 ft');
  await expect(plan).toContainText('16.12 ft');
  await expect(plan).toContainText('gores');
  const checks = page.getByTestId('saved-tarp-checks');
  await expect(checks).toContainText('16x20 brown: works, 58.6 % spare');
  await expect(checks).toContainText('small: too small by 49.49 in on the long side');
  await expect(checks.getByRole('button', { name: 'Use this tarp: small' })).toHaveCount(0);
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'goal-size.png'), fullPage: true });

  // The 12 × 8 ft tent of the first round still plans the same way.
  await page.locator('#target_height').fill('8');
  await page.locator('#target_diameter').fill('12');
  await expect(page.getByTestId('result-sector')).toContainText('218.9');
  await expect(plan).toContainText('13.33 ft');
  await expect(plan).toContainText('15 × 20 ft');
  await page.locator('#target_height').fill('7');
  await page.locator('#target_diameter').fill('8');

  await checks.getByRole('button', { name: 'Use this tarp: 16x20 brown' }).click();
  await expect(page.getByTestId('goal-line')).toContainText('Pick my own angle');
  await expect(page).toHaveURL(/goal=angle$/);
  await expect(page.locator('#tarp_width')).toHaveValue('16');
  await expect(page.locator('#tarp_length')).toHaveValue('20');
  await expect(page.locator('#tarp_choice')).toContainText('My tarp: 16x20 brown');
  expect(await leadingNumber(page, 'result-diameter')).toBeGreaterThanOrEqual(8);
  expect(errors, 'no page errors').toEqual([]);
});

test('pick my own angle: the forward controls, with the textbook cones at zero overlap', async ({ page }) => {
  const errors = watchErrors(page);
  await freshStart(page);
  await page.getByRole('button', { name: 'Pick my own angle' }).click();
  await page.locator('#tarp_width').fill('16');
  await page.locator('#tarp_length').fill('20');

  // Defaults: 240° with a 6 in overlap at the door seam.
  await expect(page.locator('#sector_angle')).toHaveValue('240');
  await expect(page.getByTestId('result-diameter')).toContainText('13.17 ft');
  await expect(page.getByTestId('result-height')).toContainText('7.52 ft');
  await expect(page.getByTestId('result-sector')).toContainText('237.1');
  await expect(page.getByTestId('result-radius')).toContainText('10 ft');
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, 'goal-angle.png'), fullPage: true });

  // The Far North "whole tarp" cut: 253.7° on 16 × 20.
  await page.getByRole('button', { name: 'Whole tarp' }).click();
  await expect(page.locator('#sector_angle')).toHaveValue('253.7');
  await expect(page.getByTestId('result-diameter')).toContainText('13.94 ft');
  await page.getByLabel('Sector angle slider').fill('200');
  await expect(page.getByTestId('result-diameter')).toContainText('10.95 ft');

  // Joining is still here: two tarps along the long edges make a bigger sheet.
  await page.getByRole('group', { name: 'Tarps sewn together' }).getByRole('button', { name: '2' }).click();
  await expect(page.getByTestId('teepee-diagram').locator('[data-part="seams"]')).toHaveCount(1);
  // A visit to the single-tarp goal draws one tarp but does not throw the joined set-up away.
  await page.getByTestId('change-goal').click();
  await page.getByRole('button', { name: 'Use most of my tarp' }).click();
  await expect(page.getByTestId('teepee-diagram').locator('[data-part="seams"]')).toHaveCount(0);
  await page.getByTestId('change-goal').click();
  await page.getByRole('button', { name: 'Pick my own angle' }).click();
  await expect(page.getByTestId('teepee-diagram').locator('[data-part="seams"]')).toHaveCount(1);
  await page.getByRole('group', { name: 'Tarps sewn together' }).getByRole('button', { name: '1' }).click();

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

test('my tarps: saved, picked in a goal, removed, and kept across a reload with the goal and the tallest person', async ({ page }) => {
  const errors = watchErrors(page);
  await freshStart(page);
  await saveTarp(page, '12x16 green', '16', '12');
  await page.getByRole('button', { name: 'Use most of my tarp' }).click();

  // The saved tarp leads the tarp picker; choosing it fills the size (sides sorted).
  await page.locator('#tarp_choice').selectOption({ label: 'My tarp: 12x16 green' });
  await expect(page.locator('#tarp_width')).toHaveValue('12');
  await expect(page.locator('#tarp_length')).toHaveValue('16');
  // 12 × 16 at the Far North whole-tarp cut is 240°: the standing option cannot beat that tarp's size.
  await expect(page.getByTestId('option-tallest').locator('[data-field="angle"]')).toHaveText('180.0°');
  await page.getByRole('button', { name: 'Use this: Tallest' }).click();
  await page.locator('#person_height').fill('5.5');
  await page.locator('#tarp_width').fill('9');
  await expect(page.locator('#tarp_choice')).toHaveValue('custom');

  // Save the typed tarp from inside the goal.
  await page.getByRole('button', { name: /^My tarps/ }).click();
  const panel = page.getByTestId('my-tarps');
  await panel.locator('#tarp_label').fill('odd one');
  await panel.getByRole('button', { name: 'Save the tarp above' }).click();
  await expect(panel.getByTestId('saved-tarp')).toHaveCount(2);

  await page.reload();
  await expect(page.getByTestId('goal-line')).toContainText('Use most of my tarp');
  await expect(page.locator('#person_height')).toHaveValue('5.5');
  await expect(page.locator('#tarp_width')).toHaveValue('9');
  await expect(page.locator('#tarp_choice')).toContainText('My tarp: odd one');
  await expect(page.getByTestId('option-tallest')).toHaveAttribute('data-selected', 'true');
  await page.getByRole('button', { name: /^My tarps/ }).click();
  await expect(page.getByTestId('my-tarps').getByTestId('saved-tarp')).toHaveCount(2);

  // Opening the bare link again restores the last goal; removing a tarp sticks too.
  await page.goto('/#/');
  await page.getByRole('link', { name: 'Teepee calculator', exact: true }).click();
  await expect(page.getByTestId('goal-line')).toContainText('Use most of my tarp');
  await page.getByRole('button', { name: /^My tarps/ }).click();
  await page.getByTestId('my-tarps').getByRole('button', { name: 'Remove odd one' }).click();
  await expect(page.getByTestId('my-tarps').getByTestId('saved-tarp')).toHaveCount(1);
  await page.reload();
  await page.getByRole('button', { name: /^My tarps/ }).click();
  await expect(page.getByTestId('my-tarps').getByTestId('saved-tarp')).toHaveCount(1);
  await expect(page.getByTestId('my-tarps')).toContainText('12x16 green');

  // "change goal" goes back to the cards, and that is remembered as well.
  await page.getByTestId('change-goal').click();
  await page.reload();
  await expect(page.getByTestId('goal-picker')).toBeVisible();
  expect(errors, 'no page errors').toEqual([]);
});

test('a goal deep link opens that goal; a bad one opens the picker', async ({ page }) => {
  await freshStart(page, '#/teepee?goal=size');
  await expect(page.getByTestId('goal-line')).toContainText('Build to a size');
  await expect(page.locator('#target_height')).toBeVisible();
  await expect(page.getByTestId('teepee-plan')).toContainText('Save a tarp under My tarps to check it here.');
  await page.goto('/#/teepee?goal=most');
  await expect(page.getByTestId('tarp-options')).toBeVisible();
  await page.goto('/#/teepee?goal=nonsense');
  await expect(page.getByTestId('goal-picker')).toBeVisible();
  await expect(page).toHaveURL(/#\/teepee$/);
  await page.goto('/#/');
  await page.goto('/#/teepee?goal=nonsense');
  await page.reload();
  await expect(page.getByTestId('goal-picker')).toBeVisible();
});

test('the 3D scene renders with the stove, the person and the cot', async ({ page }) => {
  const errors = watchErrors(page);
  await freshStart(page, '#/teepee?goal=angle');
  const scene = page.getByTestId('teepee-scene');
  await expect(scene.locator('canvas')).toHaveCount(1, { timeout: 30_000 });
  await expect(scene).not.toContainText('needs WebGL');
  for (const name of ['tent', 'stove', 'pipe', 'person', 'cot', 'ground']) {
    await expect(scene).toHaveAttribute('data-objects', new RegExp(`(^|,)${name}(,|$)`));
  }
  const fit = page.getByTestId('teepee-fit');
  await expect(fit).toContainText('Stove: clear by 24.62 in (needs 18 in)');
  await expect(fit).toContainText('Standing circle');

  // The canvas is actually drawing: it repaints when an object goes.
  const canvas = scene.locator('canvas');
  await page.waitForTimeout(800);
  const all = await canvas.screenshot();
  if (SHOTS) await scene.screenshot({ path: path.join(SHOTS, 'scene.png') });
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
  await freshStart(page, '#/teepee?goal=angle');
  const diagram = page.getByTestId('teepee-diagram');
  await expect(diagram.locator('svg')).toBeVisible();
  for (const part of ['sheet', 'sector', 'apex', 'door']) {
    await expect(diagram.locator(`[data-part="${part}"]`)).toHaveCount(1);
  }
  await expect(diagram).toContainText('string R = 10 ft');
  await expect(diagram).toContainText('240.0°');
  const box = await diagram.locator('svg').boundingBox();
  expect(box && box.width > 250 && box.height > 150, 'diagram has a real size').toBeTruthy();
  if (SHOTS) await diagram.screenshot({ path: path.join(SHOTS, 'cut-diagram.png') });

  // 16 × 24 at 240° is limited by the 16 ft depth: R = 16 / 1.5.
  await page.locator('#tarp_length').fill('24');
  await expect(diagram).toContainText('string R = 10.67 ft');
  await expect(page.getByTestId('teepee-steps').locator('li').first()).toContainText('24 ft');

  // Allowances add and remove their marks.
  await expect(diagram.locator('[data-part="overlap"]')).toHaveCount(1);
  await expect(diagram.locator('[data-part="hem"]')).toHaveCount(0);
  await page.getByRole('button', { name: /^Allowances/ }).click();
  await page.locator('#overlap').fill('0');
  await page.locator('#hem').fill('2');
  await expect(diagram.locator('[data-part="overlap"]')).toHaveCount(0);
  await expect(diagram.locator('[data-part="hem"]')).toHaveCount(1);
  expect(errors, 'no page errors').toEqual([]);
});
