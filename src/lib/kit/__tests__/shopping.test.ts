// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { makeRectOutline } from '../../pattern-engine/geometry/paths.js';
import type { Piece } from '../../pattern-engine/graph/Piece.js';
import { stripBuys } from '../../marker/plan.js';
import { makeEmptyKit, addMember, setMemberQuantity } from '../file.js';
import { resolveKit } from '../resolve.js';
import type { ResolvedMember } from '../types.js';
import { DEFAULT_SLING_INPUTS } from '../../../generators/sling/defaults.js';
import { makeDefaultMicroRigProject } from '../../../state/useMicroRigProject.js';
import { buildShoppingList, shoppingListCsv } from '../shopping.js';
import { kitSources } from '../sources.js';

function piece(id: string, materialId: string, w: number, h: number, quantity = 1): Piece {
  return { id, name: id, mirror: false, quantity, materialId, paths: [makeRectOutline(`${id}-o`, w, h)], annotations: [] };
}
const A: ResolvedMember = { id: 'A', label: 'Rig', quantity: 1, generatorId: 'sling', pieces: [piece('webbing-25', 'webbing-25', 25, 300, 2), piece('fabric-a', 'cordura-500', 600, 400)], hardware: [{ id: 'buckle-25', name: 'Side-release buckle 25 mm', quantity: 2 }] };
const B: ResolvedMember = { id: 'B', label: 'Pouch', quantity: 2, generatorId: 'micro-rig', pieces: [piece('webbing-25', 'webbing-25', 25, 300), piece('webbing-38', 'webbing-38', 38, 500), piece('velcro-hook', 'velcro-hook', 25, 100), piece('fabric-b', 'cordura-500', 400, 400)], hardware: [{ id: 'buckle-25', name: 'Buckle', quantity: 1, notes: 'matte' }, { id: 'dring-25', name: 'D-ring 25 mm', quantity: 4 }] };
const fixture = (): ResolvedMember[] => [A, B];

describe('kit shopping list', () => {
  it('test_01_sources: maps members to marker sources by reference', () => {
    const result = kitSources(fixture());
    expect(result.map(({ sourceId, multiplier, label }) => [sourceId, multiplier, label])).toEqual([['A', 1, 'Rig'], ['B', 2, 'Pouch']]);
    expect(result[0]?.pieces).toBe(A.pieces); expect(result[1]?.pieces).toBe(B.pieces);
  });
  it('test_02_webbing_by_width: combines webbing by material and width', () => {
    const strips = buildShoppingList(fixture()).strips;
    expect(strips.filter((s) => s.materialId.startsWith('webbing'))).toEqual(expect.arrayContaining([
      expect.objectContaining({ materialId: 'webbing-25', widthMm: 25, totalLengthMm: 1200, lengthM: 1.2, kind: 'webbing' }),
      expect.objectContaining({ materialId: 'webbing-38', widthMm: 38, totalLengthMm: 1000, lengthM: 1, kind: 'webbing' }),
    ]));
  });
  it('test_03_velcro_listed: includes Velcro and sorts it after webbing', () => {
    const strips = buildShoppingList(fixture()).strips;
    expect(strips.map((s) => s.materialId)).toEqual(['webbing-25', 'webbing-38', 'velcro-hook']);
    expect(strips[2]).toMatchObject({ widthMm: 25, totalLengthMm: 200, kind: 'velcro', trimAfterSew: true });
  });
  it('test_04_hardware_merged: combines counts, notes and member provenance', () => {
    expect(buildShoppingList(fixture()).hardware).toEqual([
      { id: 'buckle-25', name: 'Side-release buckle 25 mm', quantity: 4, notes: ['matte'], fromMembers: ['A', 'B'] },
      { id: 'dring-25', name: 'D-ring 25 mm', quantity: 8, notes: [], fromMembers: ['B'] },
    ]);
  });
  it('test_05_fabric_area: multiplies fabric area and piece count', () => {
    expect(buildShoppingList(fixture()).fabric).toEqual([{ materialId: 'cordura-500', areaMm2: 560000, pieceCount: 3, areaM2: 0.56 }]);
  });
  it('test_06_quantity_multiplies: scales member quantities without mutation', () => {
    const members = structuredClone(fixture()); const before = structuredClone(members);
    members[0]!.quantity = 3;
    const list = buildShoppingList(members);
    expect(list.strips.find((s) => s.materialId === 'webbing-25')?.totalLengthMm).toBe(2400);
    expect(list.hardware.find((h) => h.id === 'buckle-25')?.quantity).toBe(8);
    expect(members).toEqual([{ ...before[0]!, quantity: 3 }, before[1]]);
  });
  it('test_07_empty: returns empty arrays and header-only CSV blocks', () => {
    const list = buildShoppingList([]);
    expect(list).toEqual({ fabric: [], strips: [], hardware: [] });
    expect(shoppingListCsv(list)).toBe('Material,Pieces,Area (m2)\n\nKind,Material,Width (mm),Total length (m),Total length (yd),Cuts,Note\n\nItem,Name,Quantity,Notes');
  });
  it('test_08_csv: formats blocks, shrinkage notes and RFC 4180 quotes', () => {
    const list = buildShoppingList(fixture()); const csv = shoppingListCsv(list);
    expect(csv).toContain('cordura-500,3,0.5600');
    expect(csv.split('\n')).toContain('webbing,webbing-25,25,1.200,1.312,4,long run: cut long and trim after sewing');
    expect(csv.split('\n')).toContain('velcro,velcro-hook,25,0.200,0.219,2,"cut 2"" long and trim after sewing: Velcro shrinks under the stitch"');
    expect(csv.split('\n')).toContain('buckle-25,Side-release buckle 25 mm,4,matte');
    const withComma = structuredClone(list); withComma.hardware[0]!.name = 'Buckle, side release';
    expect(shoppingListCsv(withComma)).toContain('buckle-25,"Buckle, side release",4,matte');
  });
  it('test_09_real_kit: resolves default sling and micro-rig projects and scales contributions', () => {
    let kit = makeEmptyKit('test', 'now');
    const sling = addMember(kit, JSON.stringify({ schemaVersion: 9, generatorId: 'sling', inputs: DEFAULT_SLING_INPUTS }), 'now');
    expect(sling.ok).toBe(true); if (!sling.ok) return; kit = sling.kit;
    const defaultRig = makeDefaultMicroRigProject();
    const rig = addMember(kit, JSON.stringify(defaultRig), 'now');
    expect(rig.ok).toBe(true); if (!rig.ok) return; kit = rig.kit;
    const resolved = resolveKit(kit); expect(resolved.ok).toBe(true); if (!resolved.ok) return;
    const list = buildShoppingList(resolved.members);
    expect(list.fabric.length).toBeGreaterThan(0); expect(list.strips.length + list.hardware.length).toBeGreaterThan(0);
    expect(list.fabric.every((r) => Number.isFinite(r.areaMm2) && r.areaMm2 > 0)).toBe(true);
    expect(list.strips.every((r) => Number.isFinite(r.totalLengthMm) && r.totalLengthMm > 0)).toBe(true);
    const changed = setMemberQuantity(kit, kit.members[0]!.id, 2, 'now'); const resolvedChanged = resolveKit(changed);
    expect(resolvedChanged.ok).toBe(true); if (!resolvedChanged.ok) return;
    const next = buildShoppingList(resolvedChanged.members);
    expect(next.strips.reduce((sum, row) => sum + row.totalLengthMm, 0)).toBeGreaterThan(list.strips.reduce((sum, row) => sum + row.totalLengthMm, 0));
    expect(next.hardware.reduce((sum, row) => sum + row.quantity, 0)).toBeGreaterThan(list.hardware.reduce((sum, row) => sum + row.quantity, 0));
  });
  it('test_10_strips_match_planner: preserves planner totals by material and width', () => {
    const members = fixture(); const list = buildShoppingList(members); const buys = stripBuys(kitSources(members));
    for (const row of list.strips) expect(row.totalLengthMm).toBe(buys.find((buy) => buy.materialId === row.materialId && buy.widthMm === row.widthMm)?.totalLengthMm);
  });
});
