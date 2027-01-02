import { test, expect, type Page } from '@playwright/test';

/**
 * Sewing reference round 2: the box-X diagram, the buckle tab and patch
 * calculators, the thread tension pictures, and the learn-to-sew path (tick,
 * reload, reset, print layout), at desktop and phone width.
 */

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  return errors;
}

async function open(page: Page, hash: string) {
  await page.goto('/');
  await page.evaluate(() => {
    for (const k of Object.keys(localStorage)) if (k.startsWith('stitchsmith.')) localStorage.removeItem(k);
  });
  await page.goto(`/${hash}`);
  await page.reload();
}

const noSidewaysScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

test('reference: box-X diagram drawn in sewing order, with its list and source', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, '#/reference?topic=stitch-patterns');
  const diagram = page.getByTestId('box-x-diagram');
  await expect(diagram).toBeVisible();
  const legs = await diagram.locator('[data-leg]').evaluateAll((els) => els.map((e) => e.getAttribute('data-leg')));
  expect(legs).toEqual(['UR-LR', 'LR-LL', 'LL-UL', 'UL-UR', 'UR-LL', 'LL-UL', 'UL-LR', 'LR-UR']);
  await expect(page.locator('#procedure-steps li')).toHaveCount(6);
  await expect(page.getByText('(Army TM 4-42.21, p. 13-4)').first()).toBeVisible();
  await expect(page.getByRole('table', { name: /Bar tack sizes/ })).toContainText('3/8" x 1/8"');
  await expect(page.getByRole('list', { name: 'Sources for this topic' }).getByRole('link')).toHaveCount(3);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(diagram).toBeVisible();
  const box = await diagram.boundingBox();
  expect(box!.width).toBeLessThanOrEqual(390);
  expect(await noSidewaysScroll(page)).toBe(true);
  expect(errors).toEqual([]);
});

test('reference: buckle tab calculator', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, '#/reference?topic=buckle-tabs');
  const result = page.getByRole('status');
  await expect(result).toContainText('Cut 4" each');
  await page.getByLabel('Fold type').selectOption('3');
  await expect(result).toContainText('Cut 5.5" each (the manual allows 5" to 6")');
  await page.getByLabel('Fold type').selectOption('4');
  await page.getByLabel('How many tabs').fill('3');
  await expect(result).toContainText('Cut 8" each. 3 tabs take 24" of webbing.');
  await page.getByLabel(/Finished tab length/).fill('0');
  await expect(result).toHaveText('Enter a finished length above 0.');
  await page.getByRole('article').getByRole('link', { name: 'Strap ends and cut length' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Strap ends and cut length' })).toBeVisible();
  await expect(page.getByRole('article').getByRole('link', { name: 'Buckle tabs (chapes)' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('reference: patch calculator changes with the fabric', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, '#/reference?topic=patching');
  const result = page.getByRole('status');
  await expect(result).toContainText('Cut a 7" square for a 6" finished patch.');
  await page.getByLabel('Fabric').selectOption('canvas');
  await page.getByLabel('Damage width (in)').fill('3');
  await page.getByLabel('Damage height (in)').fill('3');
  await expect(result).toContainText('Cut an 8.5" square for a 7" finished patch.');
  await expect(page.getByTestId('patch-source')).toContainText('Army TM 4-42.21, p. 9-2, 9-3');
  await expect(page.getByTestId('patch-source')).toContainText('cotton duck');
  await page.getByLabel('Fabric').selectOption('clothing');
  await page.getByLabel('Damage width (in)').fill('1');
  await page.getByLabel('Damage height (in)').fill('0.5');
  await expect(result).toContainText('Cut 6" x 5.5" for a 5" x 4.5" finished patch.');
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await noSidewaysScroll(page)).toBe(true);
  expect(errors).toEqual([]);
});

test('reference: thread tension pictures, side by side then stacked', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, '#/reference');
  await page.getByRole('searchbox').fill('bird nest');
  await page.getByRole('link', { name: 'Thread tension, by picture' }).click();
  const ids = ['balanced', 'needle-tight', 'bobbin-tight'];
  for (const id of ids) await expect(page.getByTestId(`tension-${id}`).getByRole('img')).toBeVisible();
  const tops = async () => Promise.all(ids.map(async (id) => (await page.getByTestId(`tension-${id}`).boundingBox())!.y));
  const wide = await tops();
  expect(Math.max(...wide) - Math.min(...wide)).toBeLessThan(2);
  await page.setViewportSize({ width: 390, height: 844 });
  const narrow = await tops();
  expect(narrow[1]).toBeGreaterThan(narrow[0] + 50);
  expect(narrow[2]).toBeGreaterThan(narrow[1] + 50);
  expect(await noSidewaysScroll(page)).toBe(true);
  expect(errors).toEqual([]);
});

test('learn: tick, reload, reset', async ({ page }) => {
  const errors = watchErrors(page);
  await open(page, '#/');
  await page.getByRole('link', { name: 'Learn to sew', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Learn to sew', level: 1 })).toBeVisible();
  const progress = page.getByTestId('learn-progress');
  await expect(progress).toHaveText('0 of 10 steps done');
  const first = page.getByTestId('learn-step-1').getByRole('checkbox');
  await expect(first).toHaveCount(3);
  for (let i = 0; i < 3; i++) await first.nth(i).check();
  await page.getByTestId('learn-step-3').getByRole('checkbox').first().check();
  await expect(progress).toHaveText('1 of 10 steps done');

  await page.reload();
  await expect(progress).toHaveText('1 of 10 steps done');
  for (let i = 0; i < 3; i++) await expect(first.nth(i)).toBeChecked();
  await expect(page.getByTestId('learn-step-3').getByRole('checkbox').first()).toBeChecked();

  await page.getByRole('button', { name: 'Reset ticks' }).click();
  await expect(progress).toHaveText('0 of 10 steps done');
  await page.reload();
  await expect(progress).toHaveText('0 of 10 steps done');
  await expect(first.nth(0)).not.toBeChecked();

  await page.setViewportSize({ width: 390, height: 844 });
  expect(await noSidewaysScroll(page)).toBe(true);
  expect(errors).toEqual([]);
});

test('learn: print layout has one step per page and no navigation', async ({ page }) => {
  await open(page, '#/learn');
  await expect(page.getByRole('heading', { name: 'Learn to sew', level: 1 })).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('button', { name: 'Back to home' })).toBeHidden();
  await expect(page.getByRole('button', { name: 'Reset ticks' })).toBeHidden();
  await expect(page.getByRole('link', { name: 'Sewing reference' })).toBeHidden();
  await expect(page.getByTestId('learn-step-1')).toBeVisible();
  const breaks = await page.locator('.learn-step').evaluateAll((els) => els.map((e) => getComputedStyle(e).breakBefore));
  expect(breaks).toEqual(['auto', ...Array(9).fill('page')]);
  // Chromium's own paginator agrees: ten steps, ten sheets.
  const pdf = await page.pdf({ format: 'Letter' });
  expect((pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length).toBe(10);
});
