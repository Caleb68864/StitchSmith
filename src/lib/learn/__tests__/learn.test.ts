// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { isValidPage } from '../../reference/index.js';
import { PATTERNS } from '../../../app/patternRegistry.js';
import { LEARN_GAPS, LEARN_NEXT, LEARN_ORDER_NOTE, LEARN_SOURCE, LEARN_STEPS, LEARN_STORAGE_KEY, MACHINE_PASS_CHECK, loadTicks, saveTicks, stepDone, tickKey } from '../index.js';

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m };
};
const blocked = {
  getItem: () => { throw new Error('blocked'); },
  setItem: () => { throw new Error('blocked'); },
  removeItem: () => { throw new Error('blocked'); },
};

describe('learn-to-sew steps', () => {
  it('are the ten steps in the brief\'s order, each citing its PDF pages', () => {
    expect(LEARN_STEPS.map((s) => [s.n, s.title, s.page, s.who])).toEqual([
      [1, 'Basting by hand', 'PDF 552-553', 'Child'],
      [2, 'Felling stitch by hand', 'PDF 563-564', 'Child'],
      [3, 'Simple seam', 'PDF 799, PDF 801', 'Child, supervised'],
      [4, 'Seam 1, hem', 'PDF 800-801', 'Child, supervised'],
      [5, 'Seam 2, folded edge on top', 'PDF 806-807', 'Child, supervised'],
      [6, 'Seam 3, topstitched seam', 'PDF 812-813', 'Child, supervised'],
      [7, 'Seam 6, turned edge', 'PDF 833-834', 'Older child'],
      [8, 'Seam 5, lapped and topstitched', 'PDF 825-826', 'Older child'],
      [9, 'Seam 4, interlocked', 'PDF 818-820', 'Older child'],
      [10, 'Simple top patch', 'PDF 843-848', 'Older child'],
    ]);
    expect(LEARN_SOURCE).toBe('army-fabric-course');
    for (const s of LEARN_STEPS) {
      expect(isValidPage(LEARN_SOURCE, s.page), s.title).toBe(true);
      expect(s.how.length).toBeGreaterThan(0);
      expect(s.cut).toBeTruthy();
      expect(new Set(s.checks.map((c) => c.id)).size).toBe(s.checks.length);
      for (const c of s.checks) if (c.page) expect(isValidPage(LEARN_SOURCE, c.page), c.text).toBe(true);
    }
    expect(new Set(LEARN_STEPS.map((s) => s.id)).size).toBe(10);
  });

  it('give every machine seam the shared pass check and the hand steps their own', () => {
    for (const s of LEARN_STEPS) {
      const machine = s.n >= 3 && s.n <= 9;
      expect(s.checksFrom, s.title).toBe(machine ? 'course' : 'ours');
      if (machine) expect(s.checks.slice(0, MACHINE_PASS_CHECK.length)).toEqual([...MACHINE_PASS_CHECK]);
    }
    expect(MACHINE_PASS_CHECK.map((c) => c.text).join(' | ')).toBe('The line is straight and even | A 1" backstitch at each end (7/8" to 1 1/8" passes) | No loose or skipped stitches | The threads lock in the middle of the fabric | No puckers | No raw edge showing');
  });

  it('record stitches per inch only where the course gives them', () => {
    const spi = Object.fromEntries(LEARN_STEPS.flatMap((s) => s.checks.filter((c) => c.id === 'spi').map((c) => [s.title, `${c.text} ${c.page}`])));
    expect(spi).toEqual({
      'Seam 3, topstitched seam': '12 to 14 stitches per inch PDF 812',
      'Seam 4, interlocked': '12 to 14 stitches per inch PDF 818',
      'Seam 5, lapped and topstitched': '14 to 16 stitches per inch PDF 825',
    });
  });

  it('say that the seam order differs from the course, and list what is not known', () => {
    expect(LEARN_ORDER_NOTE).toMatch(/number order/);
    expect(LEARN_ORDER_NOTE).toMatch(/seam 4 the hardest/);
    expect(LEARN_GAPS.length).toBeGreaterThan(0);
  });

  it('point to real generators afterwards', () => {
    expect(LEARN_NEXT.length).toBeGreaterThanOrEqual(2);
    expect(LEARN_NEXT.length).toBeLessThanOrEqual(3);
    for (const n of LEARN_NEXT) expect(PATTERNS.some((p) => p.route === n.route), n.route).toBe(true);
  });
});

describe('learn progress', () => {
  const step = LEARN_STEPS[0];
  const all = new Set(step.checks.map((c) => tickKey(step, c)));

  it('a step is done when every check is ticked', () => {
    expect(stepDone(step, new Set())).toBe(false);
    expect(stepDone(step, new Set([...all].slice(1)))).toBe(false);
    expect(stepDone(step, all)).toBe(true);
  });

  it('round-trips through storage and clears on reset', () => {
    const store = memory();
    expect(saveTicks(all, store)).toBe(true);
    expect(loadTicks(store)).toEqual(all);
    expect(saveTicks(new Set(), store)).toBe(true);
    expect(store.m.has(LEARN_STORAGE_KEY)).toBe(false);
    expect(loadTicks(store).size).toBe(0);
  });

  it('survives blocked, missing and corrupt storage', () => {
    expect(loadTicks(blocked).size).toBe(0);
    expect(saveTicks(all, blocked)).toBe(false);
    expect(loadTicks(null).size).toBe(0);
    expect(saveTicks(all, null)).toBe(false);
    const store = memory();
    store.setItem(LEARN_STORAGE_KEY, '{not json');
    expect(loadTicks(store).size).toBe(0);
    store.setItem(LEARN_STORAGE_KEY, '{"a":1}');
    expect(loadTicks(store).size).toBe(0);
    store.setItem(LEARN_STORAGE_KEY, '["basting:fold", 7, null]');
    expect([...loadTicks(store)]).toEqual(['basting:fold']);
  });
});
