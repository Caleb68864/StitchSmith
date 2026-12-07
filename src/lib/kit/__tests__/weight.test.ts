// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { computeKitWeight } from '../weight.js';
import type { KitShoppingList } from '../shopping.js';
import type { KitDensities } from '../types.js';
import { addMember, makeEmptyKit } from '../file.js';
import { resolveKit } from '../resolve.js';
import { buildShoppingList } from '../shopping.js';
import { DEFAULT_SLING_INPUTS } from '../../../generators/sling/defaults.js';

const fixture = (): KitShoppingList => ({
  fabric: [
    { materialId: 'cordura-500', areaMm2: 1000000, areaM2: 1, pieceCount: 2 },
    { materialId: 'pu-coated', areaMm2: 500000, areaM2: 0.5, pieceCount: 1 },
  ],
  strips: [
    { kind: 'webbing', materialId: 'webbing-25', widthMm: 25, totalLengthMm: 1200, lengthM: 1.2, lengthYd: 0, cutCount: 1, trimAfterSew: false, shrinkageNote: null },
    { kind: 'velcro', materialId: 'velcro-hook', widthMm: 25, totalLengthMm: 200, lengthM: 0.2, lengthYd: 0, cutCount: 1, trimAfterSew: false, shrinkageNote: null },
  ],
  hardware: [
    { id: 'buckle-25', name: 'Buckle', quantity: 4, notes: [], fromMembers: [] },
    { id: 'dring-25', name: 'D-ring', quantity: 8, notes: [], fromMembers: [] },
  ],
});
const emptyDensities = (): KitDensities => ({ fabricGsm: {}, stripGPerM: {} });
const keys = ['cordura-500', 'pu-coated', 'webbing-25|25', 'velcro-hook|25'];

describe('computeKitWeight', () => {
  it('test_01_no_densities: reports each missing density', () => {
    const result = computeKitWeight(fixture(), emptyDensities());
    expect(result.lines.map((line) => line.weightG)).toEqual([null, null, null, null]);
    expect(result.totalG).toBe(0); expect(result.complete).toBe(false); expect(result.missing).toEqual(keys);
  });
  it('test_02_fabric_gsm: applies entered gsm to fabric area', () => {
    const result = computeKitWeight(fixture(), { fabricGsm: { 'cordura-500': 200, 'pu-coated': 100 }, stripGPerM: {} });
    expect(result.lines.slice(0, 2).map((line) => line.weightG)).toEqual([200, 50]);
  });
  it('test_03_strip_g_per_m: applies entered grams per metre', () => {
    const result = computeKitWeight(fixture(), { fabricGsm: {}, stripGPerM: { 'webbing-25|25': 10, 'velcro-hook|25': 8 } });
    expect(result.lines[2]!.weightG).toBeCloseTo(12, 9); expect(result.lines[3]!.weightG).toBeCloseTo(1.6, 9);
  });
  it('test_04_partial: leaves unspecified line weights null', () => {
    const result = computeKitWeight(fixture(), { fabricGsm: { 'cordura-500': 200 }, stripGPerM: {} });
    expect(result.totalG).toBe(200); expect(result.complete).toBe(false); expect(result.missing).toEqual(keys.slice(1));
    expect(result.lines.slice(1).map((line) => line.weightG)).toEqual([null, null, null]);
  });
  it('test_05_complete: sums all entered densities', () => {
    const result = computeKitWeight(fixture(), { fabricGsm: { 'cordura-500': 200, 'pu-coated': 100 }, stripGPerM: { 'webbing-25|25': 10, 'velcro-hook|25': 8 } });
    expect(result.complete).toBe(true); expect(result.missing).toEqual([]); expect(result.totalG).toBeCloseTo(263.6, 9);
  });
  it('test_06_invalid_densities_are_missing: rejects nonpositive and malformed values', () => {
    for (const value of [0, -1, NaN, Infinity, '12'] as unknown[]) {
      const result = computeKitWeight(fixture(), { fabricGsm: { 'cordura-500': value as number }, stripGPerM: {} });
      expect(result.lines[0]!.weightG).toBeNull(); expect(result.missing).toContain('cordura-500');
    }
  });
  it('test_07_unrelated_keys_ignored: does not use densities absent from the list', () => {
    const base = computeKitWeight(fixture(), emptyDensities());
    const withExtras = computeKitWeight(fixture(), { fabricGsm: { 'nylon-ripstop': 2 }, stripGPerM: { 'webbing-99|99': 3 } });
    expect(withExtras).toEqual(base);
  });
  it('test_08_hardware_excluded: counts hardware without adding weight', () => {
    const list = fixture(); const withHardware = computeKitWeight(list, emptyDensities());
    const withoutHardware = computeKitWeight({ ...list, hardware: [] }, emptyDensities());
    expect(withHardware.hardwareExcluded).toEqual({ count: 12, ids: ['buckle-25', 'dring-25'] });
    expect(withHardware.totalG).toBe(withoutHardware.totalG);
  });
  it('test_09_pure: does not mutate frozen inputs', () => {
    const list = fixture(); const densities: KitDensities = { fabricGsm: { 'cordura-500': 200 }, stripGPerM: {} };
    const freeze = <T,>(value: T): T => {
      if (value && typeof value === 'object' && !Object.isFrozen(value)) {
        Object.freeze(value);
        for (const child of Object.values(value as Record<string, unknown>)) freeze(child);
      }
      return value;
    };
    const listCopy = structuredClone(list); const densityCopy = structuredClone(densities);
    expect(() => computeKitWeight(freeze(list), freeze(densities))).not.toThrow();
    expect(list).toEqual(listCopy); expect(densities).toEqual(densityCopy);
  });
  it('test_10_note_and_empty: supplies the fixed note and handles an empty list', () => {
    const result = computeKitWeight(fixture(), emptyDensities());
    expect(result.note).toBe('Weight of the cut pieces and strips from the densities you entered. Bounding-box areas include seam allowance, so finished weight differs. Hardware is not included.');
    expect(computeKitWeight({ fabric: [], strips: [], hardware: [] }, emptyDensities())).toMatchObject({ lines: [], totalG: 0, complete: true, missing: [] });
  });
  it('test_11_end_to_end: computes a resolved default sling kit from unit densities', () => {
    const added = addMember(makeEmptyKit('weight test'), JSON.stringify({ schemaVersion: 9, generatorId: 'sling', inputs: DEFAULT_SLING_INPUTS }));
    expect(added.ok).toBe(true); if (!added.ok) return;
    const resolved = resolveKit(added.kit); expect(resolved.ok).toBe(true); if (!resolved.ok) return;
    const list = buildShoppingList(resolved.members);
    const first = computeKitWeight(list, emptyDensities());
    const densities: KitDensities = { fabricGsm: {}, stripGPerM: {} };
    for (const key of first.missing) {
      if (key.includes('|')) densities.stripGPerM[key] = 1; else densities.fabricGsm[key] = 1;
    }
    const result = computeKitWeight(list, densities);
    const expected = list.fabric.reduce((sum, row) => sum + row.areaM2, 0) + list.strips.reduce((sum, row) => sum + row.lengthM, 0);
    expect(result.complete).toBe(true); expect(result.totalG).toBeCloseTo(expected, 9);
  });
});
