// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { addMember, makeEmptyKit, parseKit, removeMember, serializeKit, setMemberQuantity, stripKey } from '../file.js';
import { KIT_GENERATOR_IDS } from '../adapters.js';
import { resolveKit } from '../resolve.js';
import type { KitFile } from '../types.js';
import { makeDefaultSlingProject } from '../../../state/useSlingProject.js';
import { makeDefaultMicroRigProject } from '../../../state/useMicroRigProject.js';
import { makeDefaultMagPouchProject } from '../../../state/useMagPouchProject.js';
import { makeDefaultPaddedStrapProject } from '../../../state/usePaddedStrapProject.js';
import { makeDefaultCircleSkirtProject } from '../../../state/useCircleSkirtProject.js';

const base = (members: KitFile['members'] = []): KitFile => ({ ...makeEmptyKit('kit', 't'), members });
const member = (id: string, generatorId = 'sling', inputs: Record<string, unknown> = {}): KitFile['members'][number] => ({ id, label: id, quantity: 1, project: { schemaVersion: 1, generatorId, inputs } });
const invalid = (change: (value: Record<string, unknown>) => void) => { const v = JSON.parse(serializeKit(base())) as Record<string, unknown>; change(v); return JSON.stringify(v); };
const parseError = (text: string, msg: string) => { const result = parseKit(text); expect(result.ok).toBe(false); if (!result.ok) expect(result.error).toContain(msg); };

describe('kit file', () => {
  it('test_01_empty_kit: creates the empty shape and strip keys', () => {
    expect(makeEmptyKit('Trip', '2026-12-07T00:00:00.000Z')).toEqual({ schemaVersion: 1, kind: 'stitchsmith-kit', name: 'Trip', createdAt: '2026-12-07T00:00:00.000Z', updatedAt: '2026-12-07T00:00:00.000Z', members: [], densities: { fabricGsm: {}, stripGPerM: {} } });
    expect(stripKey('webbing-25', 25)).toBe('webbing-25|25'); expect(stripKey('webbing-25', 25.04)).toBe('webbing-25|25');
  });
  it('test_02_round_trip: preserves valid kit data', () => {
    const sling = makeDefaultSlingProject(); const rig = makeDefaultMicroRigProject();
    const kit: KitFile = { ...base([{ id: 'm1', label: sling.projectName, quantity: 1, project: { schemaVersion: sling.schemaVersion, generatorId: sling.generatorId, projectName: sling.projectName, inputs: sling.inputs as unknown as Record<string, unknown> } }, { id: 'm2', label: rig.projectName, quantity: 2, project: { schemaVersion: rig.schemaVersion, generatorId: rig.generatorId, projectName: rig.projectName, inputs: rig.inputs as unknown as Record<string, unknown> } }]), fabricWidthMm: 1473.2, napMaterialIds: ['velvet'], densities: { fabricGsm: { velvet: 280 }, stripGPerM: { 'webbing|25': 4 } } };
    expect(parseKit(serializeKit(kit))).toEqual({ ok: true, kit });
  });
  it('test_03_parse_rejects_files: reports malformed and unsupported files', () => {
    parseError('{', 'not valid JSON'); parseError('[]', 'not a StitchSmith kit file'); parseError('{"kind":"other"}', 'not a StitchSmith kit file'); parseError(invalid(v => { v.schemaVersion = 2; }), 'newer than this version'); parseError(invalid(v => { v.schemaVersion = 0; }), 'unsupported schemaVersion'); parseError(invalid(v => { delete v.densities; }), 'densities is required');
  });
  it('test_04_parse_rejects_members: rejects invalid quantities, ids, duplicates and projects', () => {
    for (const q of [0, 1.5, 100, '2']) parseError(invalid(v => { v.members = [{ ...member('m1'), quantity: q }]; }), 'quantity must be a whole number from 1 to 99');
    parseError(invalid(v => { v.members = [member('x'), member('x')]; }), 'duplicate member id x');
    parseError(invalid(v => { v.members = [{ ...member('m1'), project: { schemaVersion: 1, generatorId: 'sling' } }]; }), 'project.inputs');
    parseError(invalid(v => { v.members = [member('')]; }), 'id');
  });
  it('test_05_parse_rejects_densities: requires positive finite density and width values', () => {
    for (const value of [0, -5, 'x']) parseError(invalid(v => { v.densities = { fabricGsm: { a: value }, stripGPerM: {} }; }), 'density for a must be a number greater than 0');
    parseError(invalid(v => { v.densities = { fabricGsm: {}, stripGPerM: { 'w|25': null } }; }), 'density for w|25 must be a number greater than 0');
    parseError(invalid(v => { v.fabricWidthMm = 0; }), 'fabricWidthMm must be a number greater than 0');
    expect(parseKit(invalid(v => { v.densities = { fabricGsm: { a: 1 }, stripGPerM: { b: 2 } }; })).ok).toBe(true);
  });
  it('test_06_add_real_project: adds immutable consecutive members', () => {
    const project = makeDefaultSlingProject(); const original = makeEmptyKit('k', 'old');
    const first = addMember(original, JSON.stringify(project), 'now'); expect(first.ok).toBe(true); if (!first.ok) return;
    expect(first.kit.members[0]).toMatchObject({ id: 'm1', label: 'My Sling', quantity: 1, project: { generatorId: 'sling', inputs: project.inputs } }); expect(first.kit.members[0].project).not.toHaveProperty('createdAt');
    const second = addMember(first.kit, JSON.stringify(project), 'now'); expect(second.ok && second.kit.members[1].id).toBe('m2');
    if (second.ok) { const third = addMember(removeMember(second.kit, 'm1'), JSON.stringify(project), 'now'); expect(third.ok && third.kit.members[1].id).toBe('m3'); }
    expect(original.members).toEqual([]); expect(original.updatedAt).toBe('old');
  });
  it('test_07_add_rejects: refuses unsupported, mismatched and malformed projects', () => {
    const circle = addMember(makeEmptyKit('k'), JSON.stringify(makeDefaultCircleSkirtProject())); expect(circle.ok ? '' : circle.error).toContain('not supported in kits');
    const badVersion = { ...makeDefaultSlingProject(), schemaVersion: 999 }; expect(addMember(makeEmptyKit('k'), JSON.stringify(badVersion)).ok).toBe(false);
    const version = addMember(makeEmptyKit('k'), JSON.stringify(badVersion)); expect(version.ok ? '' : version.error).toContain('schemaVersion 999');
    expect(addMember(makeEmptyKit('k'), 'nope')).toMatchObject({ ok: false, error: 'not valid JSON' }); expect(addMember(makeEmptyKit('k'), '{"generatorId":"sling"}')).toMatchObject({ ok: false, error: 'not a saved StitchSmith project' });
  });
  it('test_08_quantity_and_remove: immutably updates and removes members', () => {
    const kit = base([member('m1')]); expect(setMemberQuantity(kit, 'm1', 3).members[0].quantity).toBe(3); expect(setMemberQuantity(kit, 'm1', 0)).toEqual(kit); expect(setMemberQuantity(kit, 'm1', 2.5)).toEqual(kit); expect(removeMember(kit, 'm1').members).toEqual([]); expect(removeMember(kit, 'z')).toEqual(kit);
  });
  it('test_09_resolve_real_members: rebuilds micro-rig, sling and mag pouch', () => {
    const projects = [makeDefaultMicroRigProject(), makeDefaultSlingProject(), makeDefaultMagPouchProject()];
    const kit = base(projects.map((p, i) => ({ id: `m${i + 1}`, label: p.projectName, quantity: i + 1, project: { schemaVersion: p.schemaVersion, generatorId: p.generatorId, projectName: p.projectName, inputs: p.inputs as unknown as Record<string, unknown> } })));
    const result = resolveKit(kit); expect(result.ok).toBe(true); if (result.ok) for (const [index, m] of result.members.entries()) { expect(m.pieces.length).toBeGreaterThan(0); expect(Array.isArray(m.hardware)).toBe(true); expect(m.pieces.every(p => p.id.length > 0)).toBe(true); expect(m.quantity).toBe(index + 1); }
  });
  it('test_10_resolve_failure: reports bad member while trying all members', () => {
    const good = member('m1', 'sling', makeDefaultSlingProject().inputs as unknown as Record<string, unknown>); const bad = member('m2', 'mag-pouch', {});
    const result = resolveKit(base([good, bad])); expect(result.ok).toBe(false); if (!result.ok) { expect(result.errors).toHaveLength(1); expect(result.errors[0]).toContain('m2'); expect(result.errors[0]).toContain('could not build'); }
  });
  it('test_11_padded_strap_and_supported_list: resolves strap and lists nine generators', () => {
    const p = makeDefaultPaddedStrapProject(); const result = resolveKit(base([{ id: 'm1', label: p.projectName, quantity: 1, project: { schemaVersion: p.schemaVersion, generatorId: p.generatorId, projectName: p.projectName, inputs: p.inputs as unknown as Record<string, unknown> } }]));
    expect(result.ok && result.members[0].pieces.length).toBeGreaterThan(0); expect(KIT_GENERATOR_IDS).toHaveLength(9); expect(KIT_GENERATOR_IDS).toContain('mag-pouch'); expect(KIT_GENERATOR_IDS).not.toContain('circle-skirt');
  });
});
