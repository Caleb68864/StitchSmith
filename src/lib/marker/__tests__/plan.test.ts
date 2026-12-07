// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { makeRectOutline } from '../../pattern-engine/geometry/paths.js';
import type { Piece } from '../../pattern-engine/graph/Piece.js';
import { allowedRotations, grainAngleOf } from '../rotations.js';
import { buyYards, mmToMetres, mmToYards, WIDTH_PRESETS } from '../yardage.js';
import { fabricAreas, nestItemsOf, planMarker, stripBuys, type MarkerSource } from '../plan.js';
import { checkNest } from '../nest.js';

function piece(id: string, w: number, h: number, extra: Partial<Piece> = {}): Piece {
  return { id, name: id, mirror: false, quantity: 1, materialId: 'cordura-500', paths: [makeRectOutline(`${id}-o`, w, h)], annotations: [], ...extra };
}
function source(...pieces: Piece[]): MarkerSource { return { sourceId: 's', label: 'Source', pieces }; }
function plan(sources: MarkerSource[], options: Parameters<typeof planMarker>[1] = { widthMm: 1000 }) {
  const result = planMarker(sources, options);
  if (!result.ok) throw new Error(result.error);
  return result.plan;
}

describe('marker plan', () => {
  it('test_01_grain_90_no_nap: keeps the grain direction', () => expect(allowedRotations({ grainAngleDeg: 90, nap: false })).toEqual([0, 180]));
  it('test_02_grain_0_no_nap: derives grain rotations', () => {
    expect(allowedRotations({ grainAngleDeg: 0, nap: false })).toEqual([90, 270]);
    expect(allowedRotations({ grainAngleDeg: 45, nap: false })).toEqual([45, 225]);
    expect(allowedRotations({ grainAngleDeg: 180, nap: false })).toEqual([90, 270]);
  });
  it('test_03_grain_with_nap: restricts grain nap to one orientation', () => {
    expect(allowedRotations({ grainAngleDeg: 90, nap: true })).toEqual([0]);
    expect(allowedRotations({ grainAngleDeg: 0, nap: true })).toEqual([90]);
  });
  it('test_04_no_grain: handles unrestricted and nap pieces', () => {
    expect(allowedRotations({ grainAngleDeg: null, nap: false })).toEqual([0, 90, 180, 270]);
    expect(allowedRotations({ grainAngleDeg: null, nap: true })).toEqual([0]);
    expect(grainAngleOf(piece('a', 10, 20, { annotations: [{ kind: 'grain' }] }))).toBe(90);
    expect(grainAngleOf(piece('b', 10, 20, { annotations: [{ kind: 'grain', angle: 0 }] }))).toBe(0);
    expect(grainAngleOf(piece('c', 10, 20))).toBeNull();
  });
  it('test_05_instances: expands quantities, mirrored pairs, fold width and source multipliers', () => {
    const p = piece('p', 100, 200, { quantity: 3 });
    const expanded = plan([{ ...source(p), multiplier: 1 }]).materials[0].items;
    expect(expanded.map((i) => i.key)).toEqual(['s/p#1', 's/p#2', 's/p#3']);
    expect(plan([source(piece('m', 100, 200, { mirror: true, quantity: 2 }))]).materials[0].items).toHaveLength(4);
    expect(plan([source(piece('f', 100, 200, { cutOnFold: true }))]).materials[0].items[0]).toMatchObject({ wMm: 200, hMm: 200 });
    expect(plan([{ ...source(p), multiplier: 2 }]).materials[0].items).toHaveLength(6);
    expect(fabricAreas([source(p)])).toEqual([{ materialId: 'cordura-500', areaMm2: 60000, pieceCount: 3 }]);
  });
  it('test_06_strips: aggregates strips and applies source multipliers', () => {
    const web = piece('web', 25, 300, { quantity: 2, materialId: 'webbing-25' });
    const binding = piece('binding', 20, 1000, { materialId: 'binding-tape' });
    const p = plan([source(web, binding)]);
    expect(p.materials).toEqual([]);
    expect(p.strips.map(({ materialId, totalLengthMm, widthMm, lengthM }) => ({ materialId, totalLengthMm, widthMm, lengthM }))).toEqual([
      { materialId: 'binding-tape', totalLengthMm: 1000, widthMm: 20, lengthM: 1 },
      { materialId: 'webbing-25', totalLengthMm: 600, widthMm: 25, lengthM: 0.6 },
    ]);
    expect(stripBuys([{ ...source(web), multiplier: 3 }])[0].totalLengthMm).toBe(1800);
    const combined = stripBuys([source(piece('a', 25, 300, { materialId: 'webbing-25' })), { sourceId: 't', label: 'Other', pieces: [piece('b', 25, 300, { materialId: 'webbing-25' })] }]);
    expect(combined).toHaveLength(1);
    expect(combined[0].totalLengthMm).toBe(600);
  });
  it('test_07_worked_plan: packs the unconstrained worked example', () => {
    const p = plan([source(piece('P1', 600, 400), piece('P2', 400, 400), piece('P3', 1000, 200))]);
    expect(p.materials).toHaveLength(1);
    expect(p.materials[0]).toMatchObject({ lengthMm: 600, lengthM: 0.6, buyYd: 0.75, utilisation: 1 });
    expect(p.materials[0].lengthYd).toBeCloseTo(0.6562, 4);
    expect(p.materials[0].nest.placements.map((item) => [item.key, item.rotationDeg, item.xMm, item.yMm, item.wMm, item.hMm])).toEqual([
      ['s/P1#1', 0, 0, 0, 600, 400], ['s/P3#1', 0, 0, 400, 1000, 200], ['s/P2#1', 0, 600, 0, 400, 400],
    ]);
    expect(p.complete).toBe(true);
  });
  it('test_08_worked_plan_grain: respects grain through placement', () => {
    const p = plan([source(piece('P1', 600, 400, { annotations: [{ kind: 'grain', angle: 0 }] }), piece('P2', 400, 400), piece('P3', 1000, 200))]);
    const marker = p.materials[0];
    expect(marker.nest.placements[0]).toMatchObject({ key: 's/P1#1', rotationDeg: 90, wMm: 400, hMm: 600 });
    expect(marker.lengthMm).toBe(800);
    expect(marker.utilisation).toBe(0.75);
    for (const item of marker.items.filter((i) => i.grainAngleDeg !== null)) {
      const placement = marker.nest.placements.find((p0) => p0.key === item.key);
      expect(placement).toBeDefined();
      expect(((item.grainAngleDeg ?? 0) + placement!.rotationDeg) % 180).toBe(90);
    }
  });
  it('test_09_nap_never_rotates: locks nap material and piece rotations', () => {
    const velvet = plan([source(piece('v1', 300, 900, { materialId: 'velvet' }), piece('v2', 900, 300, { materialId: 'velvet' }))], { widthMm: 1000, napMaterialIds: ['velvet'] });
    expect(velvet.materials[0].items.map((i) => i.rotationsDeg)).toEqual([[0], [0]]);
    expect(velvet.materials[0].nest.placements.every((placement) => placement.rotationDeg === 0)).toBe(true);
    const selective = plan([source(piece('p9', 300, 900, { materialId: 'cotton' }), piece('sibling', 300, 900, { materialId: 'cotton' }))], { widthMm: 1000, napPieceIds: ['p9'] });
    expect(selective.materials[0].items.find((i) => i.pieceId === 'p9')?.rotationsDeg).toEqual([0]);
    expect(selective.materials[0].items.find((i) => i.pieceId === 'sibling')?.rotationsDeg).toEqual([0, 90, 180, 270]);
    const p9 = selective.materials[0].items.find((i) => i.pieceId === 'p9');
    expect(p9).toBeDefined();
    expect(selective.materials[0].nest.placements.find((placement) => placement.key === p9!.key)?.rotationDeg).toBe(0);
  });
  it('test_10_too_wide: marks an unplaceable nap piece incomplete', () => {
    const p = plan([source(piece('p', 1200, 300), piece('other', 100, 100))], { widthMm: 1000, napPieceIds: ['p'] });
    expect(p.complete).toBe(false);
    expect(p.warnings.join(' ')).toContain('p');
    expect(p.warnings.join(' ')).toContain('wider than the fabric');
    expect(p.materials[0].nest.placements.map((i) => i.key)).toContain('s/other#1');
  });
  it('test_11_two_materials_and_widths: applies overrides and keeps nests sound', () => {
    const p = plan([source(piece('outer', 300, 300, { materialId: 'outer' }), piece('lining', 400, 300, { materialId: 'lining' }))], { widthMm: 1000, widthByMaterial: { lining: 1500 } });
    expect(p.materials.map((m) => m.materialId)).toEqual(['lining', 'outer']);
    expect(p.materials.map((m) => m.widthMm)).toEqual([1500, 1000]);
    for (const marker of p.materials) expect(checkNest(marker.nest, nestItemsOf(marker))).toEqual([]);
  });
  it('test_12_units_presets_and_invalid: converts units and rejects invalid widths without mutation', () => {
    expect(WIDTH_PRESETS.map(({ id, widthMm }) => [id, widthMm])).toEqual([['54', 1371.6], ['58', 1473.2], ['60', 1524]]);
    expect(mmToMetres(1500)).toBe(1.5); expect(mmToYards(914.4)).toBe(1); expect(buyYards(914.4)).toBe(1);
    expect(buyYards(1)).toBe(0.125); expect(buyYards(0)).toBe(0); expect(buyYards(915)).toBe(1.125);
    for (const widthMm of [0, Number.NaN, -3]) expect(planMarker([source(piece('p', 10, 10))], { widthMm })).toEqual({ ok: false, error: 'fabric width must be a positive number of millimetres' });
    const pieces = [piece('copy', 100, 200, { mirror: true })]; const before = structuredClone(pieces);
    planMarker([{ ...source(...pieces), multiplier: 2 }], { widthMm: 1000 });
    expect(pieces).toEqual(before);
  });
});
