// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { makeRectOutline } from '../../pattern-engine/geometry/paths.js';
import type { Piece } from '../../pattern-engine/graph/Piece.js';
import { nestItemsOf } from '../../marker/plan.js';
import { checkNest } from '../../marker/nest.js';
import { WIDTH_PRESETS } from '../../marker/yardage.js';
import { makeEmptyKit, addMember } from '../file.js';
import { buildShoppingList } from '../shopping.js';
import { planKit, planResolvedKit } from '../yardage.js';
import type { KitFile, ResolvedMember } from '../types.js';
import { makeDefaultMicroRigProject } from '../../../state/useMicroRigProject.js';
import { makeDefaultSlingProject } from '../../../state/useSlingProject.js';
import { makeDefaultMagPouchProject } from '../../../state/useMagPouchProject.js';

function piece(id: string, materialId: string, w: number, h: number, quantity = 1): Piece {
  return { id, name: id, mirror: false, quantity, materialId, paths: [makeRectOutline(`${id}-o`, w, h)], annotations: [] };
}
function member(id: string, pieces: Piece[], quantity = 1): ResolvedMember {
  return { id, label: id, quantity, generatorId: 'test', pieces, hardware: [] };
}
function realKit(widthMm?: number): KitFile {
  let kit = makeEmptyKit('yardage', 'now');
  for (const project of [makeDefaultMicroRigProject(), makeDefaultSlingProject(), makeDefaultMagPouchProject()]) {
    const added = addMember(kit, JSON.stringify(project), 'now');
    if (!added.ok) throw new Error(added.error);
    kit = added.kit;
  }
  return { ...kit, ...(widthMm === undefined ? {} : { fabricWidthMm: widthMm }) };
}

describe('kit yardage', () => {
  it('test_01_members_pack_together: combines all members in one material marker', () => {
    const result = planResolvedKit([member('A', [piece('P1', 'cordura-500', 600, 400), piece('P3', 'cordura-500', 1000, 200)]), member('B', [piece('P2', 'cordura-500', 400, 400)])], {}, { widthMm: 1000 });
    expect(result.ok).toBe(true); if (!result.ok) return;
    expect(result.plan.materials).toHaveLength(1);
    expect(result.plan.materials[0]).toMatchObject({ lengthMm: 600, utilisation: 1 });
    expect(result.plan.materials[0]?.nest.placements).toEqual([
      { key: 'A/P1#1', rotationDeg: 0, xMm: 0, yMm: 0, wMm: 600, hMm: 400 },
      { key: 'A/P3#1', rotationDeg: 0, xMm: 0, yMm: 400, wMm: 1000, hMm: 200 },
      { key: 'B/P2#1', rotationDeg: 0, xMm: 600, yMm: 0, wMm: 400, hMm: 400 },
    ]);
  });
  it('test_02_member_quantity: expands member quantity into separate items', () => {
    const result = planResolvedKit([member('B', [piece('P2', 'cordura-500', 400, 400)], 2)], {}, { widthMm: 1000 });
    expect(result.ok).toBe(true); if (!result.ok) return;
    expect(result.plan.materials[0]?.nest.placements).toEqual([
      { key: 'B/P2#1', rotationDeg: 0, xMm: 0, yMm: 0, wMm: 400, hMm: 400 },
      { key: 'B/P2#2', rotationDeg: 0, xMm: 400, yMm: 0, wMm: 400, hMm: 400 },
    ]);
    expect(result.plan.materials[0]?.lengthMm).toBe(400);
  });
  it('test_03_real_kit_sound: default projects produce a complete valid marker', () => {
    const result = planKit(realKit(), { widthMm: WIDTH_PRESETS.find((p) => p.id === '60')!.widthMm });
    expect(result.ok).toBe(true); if (!result.ok) return;
    expect(result.plan.complete).toBe(true);
    for (const material of result.plan.materials) expect(checkNest(material.nest, nestItemsOf(material))).toEqual([]);
  });
  it('test_04_real_kit_grain_and_nap: respects grain and nap rotations', () => {
    const widthMm = WIDTH_PRESETS.find((p) => p.id === '60')!.widthMm;
    const first = planKit(realKit(), { widthMm }); expect(first.ok).toBe(true); if (!first.ok) return;
    for (const material of first.plan.materials) for (const placement of material.nest.placements) {
      const item = material.items.find((candidate) => candidate.key === placement.key)!;
      if (item.grainAngleDeg !== null) expect((item.grainAngleDeg + placement.rotationDeg) % 180).toBe(90);
    }
    const napIds = first.plan.materials.map((material) => material.materialId);
    const second = planKit(realKit(), { widthMm, napMaterialIds: napIds }); expect(second.ok).toBe(true); if (!second.ok) return;
    for (const material of second.plan.materials) for (const item of material.items) {
      expect(item.rotationsDeg).toHaveLength(1);
      expect(material.nest.placements.find((placement) => placement.key === item.key)?.rotationDeg).toBe(item.rotationsDeg[0]);
    }
  });
  it('test_05_widths: plans default projects at all fabric presets', () => {
    const lengths = new Map<string, Map<string, number>>();
    let failedAt54 = false;
    for (const preset of WIDTH_PRESETS) {
      const result = planKit(realKit(), { widthMm: preset.widthMm }); expect(result.ok).toBe(true); if (!result.ok) continue;
      lengths.set(preset.id, new Map(result.plan.materials.map((material) => [material.materialId, material.lengthMm])));
      if (preset.id === '54') failedAt54 = !result.plan.complete;
    }
    for (const [materialId, length60] of lengths.get('60') ?? []) {
      const length54 = lengths.get('54')?.get(materialId);
      if (length54 !== undefined) expect(length60).toBeLessThanOrEqual(length54 * 1.05);
    }
    console.info('kit width lengths (mm):', Object.fromEntries([...lengths].map(([preset, values]) => [preset, Object.fromEntries(values)])), '54in fit failures:', failedAt54);
  });
  it('test_06_strips_match_shopping: sums strip stock across members', () => {
    const kit = realKit(WIDTH_PRESETS.find((p) => p.id === '60')!.widthMm); const result = planKit(kit);
    expect(result.ok).toBe(true); if (!result.ok) return;
    const shopping = buildShoppingList(result.members);
    for (const strip of result.plan.strips) expect(strip.totalLengthMm).toBe(shopping.strips.find((row) => row.materialId === strip.materialId && row.widthMm === strip.widthMm)?.totalLengthMm);
  });
  it('test_07_width_rules: accepts, defaults and overrides the kit width', () => {
    let kit = makeEmptyKit('width', 'now'); const sling = makeDefaultSlingProject();
    const added = addMember(kit, JSON.stringify(sling), 'now'); expect(added.ok).toBe(true); if (!added.ok) return;
    kit = { ...added.kit, fabricWidthMm: 1400 };
    expect(planKit(kit).ok).toBe(true);
    const fromKit = planKit(kit); expect(fromKit.ok).toBe(true); if (fromKit.ok) expect(fromKit.plan.materials[0]?.widthMm).toBe(1400);
    const override = planKit(kit, { widthMm: 1500 }); expect(override.ok).toBe(true); if (override.ok) expect(override.plan.materials[0]?.widthMm).toBe(1500);
    const noWidth = planKit({ ...kit, fabricWidthMm: undefined }); expect(noWidth).toMatchObject({ ok: false, error: 'choose a fabric width' });
    const optionsOnly = planKit({ ...kit, fabricWidthMm: undefined }, { widthMm: 1450 });
    expect(optionsOnly.ok).toBe(true); if (optionsOnly.ok) expect(optionsOnly.plan.materials[0]?.widthMm).toBe(1450);
  });
  it('test_08_nap_union: unions kit and call nap materials', () => {
    const result = planResolvedKit([member('x', [piece('pa', 'a', 100, 100)]), member('y', [piece('pb', 'b', 100, 100)]), member('z', [piece('pc', 'c', 100, 100)])], { napMaterialIds: ['a'] }, { widthMm: 500, napMaterialIds: ['b'] });
    expect(result.ok).toBe(true); if (!result.ok) return;
    expect(result.plan.materials.find((m) => m.materialId === 'a')?.items[0]?.rotationsDeg).toHaveLength(1);
    expect(result.plan.materials.find((m) => m.materialId === 'b')?.items[0]?.rotationsDeg).toHaveLength(1);
    expect(result.plan.materials.find((m) => m.materialId === 'c')?.items[0]?.rotationsDeg).toHaveLength(4);
  });
  it('test_09_failures: reports member failures and supports empty kits', () => {
    let bad = makeEmptyKit('bad', 'now');
    const invalid = addMember(bad, JSON.stringify({ ...makeDefaultMagPouchProject(), inputs: {} }), 'now');
    expect(invalid.ok).toBe(true); if (!invalid.ok) return;
    bad = { ...invalid.kit, members: invalid.kit.members.map((m) => ({ ...m, label: 'Broken pouch' })) };
    const failed = planKit(bad, { widthMm: 1000 }); expect(failed.ok).toBe(false); if (!failed.ok) expect(failed.error).toContain('Broken pouch');
    const empty = planKit({ ...makeEmptyKit('empty', 'now'), fabricWidthMm: 1000 });
    expect(empty).toMatchObject({ ok: true, plan: { materials: [], strips: [], complete: true } });
  });
});
