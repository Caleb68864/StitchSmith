// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { checkNest, footprint, nest } from '../nest.js';
import type { NestItem } from '../types.js';

const rotations = [0, 90, 180, 270];
const worked: NestItem[] = [
  { key: 'P1', wMm: 600, hMm: 400, rotationsDeg: rotations },
  { key: 'P2', wMm: 400, hMm: 400, rotationsDeg: rotations },
  { key: 'P3', wMm: 1000, hMm: 200, rotationsDeg: rotations },
];
const byKey = (result: ReturnType<typeof nest>) => Object.fromEntries(result.placements.map((p) => [p.key, p]));

function generated(): NestItem[] {
  let s = 12345;
  const rnd = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
  return Array.from({ length: 60 }, (_, i) => ({ key: `I${String(i).padStart(2, '0')}`, wMm: 50 + Math.floor(rnd() * 450), hMm: 50 + Math.floor(rnd() * 450), rotationsDeg: i % 3 === 0 ? rotations : i % 3 === 1 ? [0, 180] : [0] }));
}

describe('nest', () => {
  it('test_01_worked_example: matches the unconstrained table', () => {
    const r = nest(worked, 1000);
    expect(byKey(r)).toEqual({ P1: { key: 'P1', rotationDeg: 0, xMm: 0, yMm: 0, wMm: 600, hMm: 400 }, P3: { key: 'P3', rotationDeg: 0, xMm: 0, yMm: 400, wMm: 1000, hMm: 200 }, P2: { key: 'P2', rotationDeg: 0, xMm: 600, yMm: 0, wMm: 400, hMm: 400 } });
    expect(r.lengthMm).toBe(600); expect(r.utilisation).toBe(1); expect(r.unplaced).toEqual([]); expect(checkNest(r, worked)).toEqual([]);
  });
  it('test_02_worked_example_grain: matches the restricted table', () => {
    const items = worked.map((i) => i.key === 'P1' ? { ...i, rotationsDeg: [90, 270] } : i);
    const r = nest(items, 1000);
    expect(byKey(r)).toEqual({ P1: { key: 'P1', rotationDeg: 90, xMm: 0, yMm: 0, wMm: 400, hMm: 600 }, P3: { key: 'P3', rotationDeg: 0, xMm: 0, yMm: 600, wMm: 1000, hMm: 200 }, P2: { key: 'P2', rotationDeg: 0, xMm: 400, yMm: 0, wMm: 400, hMm: 400 } });
    expect(r.lengthMm).toBe(800); expect(r.utilisation).toBe(0.75); expect(checkNest(r, items)).toEqual([]);
  });
  it('test_03_gap: keeps the requested gap and permits edge contact', () => {
    const items = ['A', 'B'].map((key) => ({ key, wMm: 500, hMm: 500, rotationsDeg: [0] }));
    const r = nest(items, 1010, 10); expect(byKey(r).B).toMatchObject({ xMm: 510, yMm: 0, wMm: 500, hMm: 500 }); expect(r.lengthMm).toBe(500);
    const below = nest(items, 1000, 10); expect(byKey(below).B).toMatchObject({ xMm: 0, yMm: 510 }); expect(below.lengthMm).toBe(1010);
  });
  it('test_04_rotation_list_respected: uses only listed rotations', () => {
    const items = [{ key: 'fixed', wMm: 900, hMm: 100, rotationsDeg: [0] }, ...generated().slice(1)];
    const r = nest(items, 1200);
    for (const p of r.placements) expect(items.find((i) => i.key === p.key)?.rotationsDeg).toContain(p.rotationDeg);
    expect(byKey(r).fixed).toMatchObject({ rotationDeg: 0, wMm: 900, hMm: 100 });
  });
  it('test_05_property_sound: packs deterministic generated rectangles', () => {
    const items = generated(); const r = nest(items, 1200);
    expect(checkNest(r, items)).toEqual([]); expect(r.unplaced).toEqual([]); expect(r.utilisation).toBeGreaterThan(0); expect(r.utilisation).toBeLessThanOrEqual(1); expect(r.utilisation).toBeGreaterThanOrEqual(0.4542176156987296); expect(r.utilisation).toBeGreaterThanOrEqual(0.3);
    console.log(`measured utilisation: ${r.utilisation}`);
  });
  it('test_06_too_wide_goes_unplaced: distinguishes width from placement failure', () => {
    const items = [{ key: 'wide', wMm: 1200, hMm: 300, rotationsDeg: [0] }, { key: 'square', wMm: 500, hMm: 500, rotationsDeg: [0, 90] }];
    const r = nest(items, 1000); expect(r.unplaced).toEqual([{ key: 'wide', reason: expect.stringContaining('wide') }]); expect(r.unplaced[0].reason).toContain('wider than the fabric'); expect(byKey(r).square).toBeDefined(); expect(checkNest(r, items)).toEqual([]);
  });
  it('test_07_rotates_to_fit: accepts a listed fitting orientation', () => {
    const items = [{ key: 'turn', wMm: 1200, hMm: 300, rotationsDeg: [0, 90] }]; const r = nest(items, 1000);
    expect(byKey(r).turn).toMatchObject({ rotationDeg: 90, wMm: 300, hMm: 1200 }); expect(r.unplaced).toEqual([]); expect(r.lengthMm).toBe(1200);
  });
  it('test_08_empty_and_invalid: handles malformed dimensions safely', () => {
    expect(nest([], 100).placements).toEqual([]); expect(nest([], 100)).toMatchObject({ lengthMm: 0, utilisation: 0, unplaced: [] });
    const one = [{ key: 'x', wMm: 10, hMm: 10, rotationsDeg: [0] }, { key: 'y', wMm: 20, hMm: 20, rotationsDeg: [0] }];
    for (const width of [0, NaN, -5]) {
      const result = nest(one, width);
      expect(result.unplaced).toHaveLength(one.length);
      expect(result.unplaced.every((item) => item.reason.includes('invalid width'))).toBe(true);
    }
    expect(nest([{ key: 'zero', wMm: 0, hMm: 1, rotationsDeg: [0] }], 10).unplaced[0].reason).toBe('invalid item');
    expect(nest([{ key: 'empty', wMm: 1, hMm: 1, rotationsDeg: [] }], 10).unplaced[0].reason).toBe('invalid item');
  });
  it('test_09_deterministic: is independent of input order', () => {
    const items = generated(); const a = nest(items, 1200); expect(nest(items, 1200)).toEqual(a); expect(byKey(nest([...items].reverse(), 1200))).toEqual(byKey(a));
  });
  it('test_10_checkNest_catches_faults: reports corrupted results', () => {
    const original = nest(worked, 1000); expect(checkNest(original, worked)).toEqual([]);
    const mutate = (fn: (r: ReturnType<typeof nest>) => void) => { const r = structuredClone(original); fn(r); return checkNest(r, worked); };
    expect(mutate((r) => { r.placements.find((p) => p.key === 'P2')!.xMm = 500; }).some((m) => m.includes('overlap') && m.includes('P2') && m.includes('P1'))).toBe(true);
    expect(mutate((r) => { r.placements.find((p) => p.key === 'P2')!.xMm = 700; }).some((m) => m.includes('outside the fabric width'))).toBe(true);
    expect(mutate((r) => { r.placements.find((p) => p.key === 'P1')!.rotationDeg = 45; }).some((m) => m.includes('rotation not allowed'))).toBe(true);
    expect(mutate((r) => { r.placements = r.placements.filter((p) => p.key !== 'P3'); }).some((m) => m.includes('missing'))).toBe(true);
    expect(mutate((r) => { r.placements.push({ ...r.placements[0] }); }).some((m) => m.includes('placed twice'))).toBe(true);
    expect(mutate((r) => { r.placements.find((p) => p.key === 'P1')!.wMm = 601; }).some((m) => m.includes('wrong footprint'))).toBe(true);
    expect(mutate((r) => { r.placements[0].key = 'unknown'; }).some((m) => m.includes('unknown key'))).toBe(true);
    expect(mutate((r) => { r.placements.find((p) => p.key === 'P1')!.xMm = NaN; }).some((m) => m.includes('outside the fabric width'))).toBe(true);
  });
  it('test_11_non_right_angle: rounds diagonal footprints to three decimals', () => {
    const item = { key: 'diag', wMm: 100, hMm: 100, rotationsDeg: [45] }; const f = footprint(100, 100, 45); const r = nest([item], 1000);
    expect(f.wMm).toBeCloseTo(141.421, 3); expect(f.hMm).toBeCloseTo(141.421, 3); expect(byKey(r).diag).toMatchObject({ xMm: 0, yMm: 0 }); expect(checkNest(r, [item])).toEqual([]);
  });
  it('test_12_footprint: swaps dimensions for quarter turns', () => {
    expect(footprint(600, 400, 90)).toEqual({ wMm: 400, hMm: 600 }); expect(footprint(600, 400, 180)).toEqual({ wMm: 600, hMm: 400 }); expect(footprint(600, 400, 270)).toEqual({ wMm: 400, hMm: 600 }); expect(footprint(600, 400, 0)).toEqual({ wMm: 600, hMm: 400 });
  });
});
