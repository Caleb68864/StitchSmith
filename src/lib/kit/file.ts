import { KNOWN_SCHEMA_VERSIONS, generatorTitle } from '../../export/projectEnvelopeIO.js';
import { isPlainObject } from '../../utils/isPlainObject.js';
import { KIT_GENERATOR_IDS } from './adapters.js';
import type { KitFile, KitMember } from './types.js';

export const KIT_SCHEMA_VERSION = 1;
export function stripKey(materialId: string, widthMm: number): string { return `${materialId}|${Math.round(widthMm * 10) / 10}`; }
export function makeEmptyKit(name: string, now = new Date().toISOString()): KitFile {
  return { schemaVersion: 1, kind: 'stitchsmith-kit', name, createdAt: now, updatedAt: now, members: [], densities: { fabricGsm: {}, stripGPerM: {} } };
}
export function serializeKit(kit: KitFile): string { return JSON.stringify(kit, null, 2); }
type ParseResult = { ok: true; kit: KitFile } | { ok: false; error: string };
const fail = (error: string): ParseResult => ({ ok: false, error });
export function parseKit(text: string): ParseResult {
  let value: unknown;
  try { value = JSON.parse(text); } catch { return fail('not valid JSON'); }
  if (!isPlainObject(value) || value.kind !== 'stitchsmith-kit') return fail('not a StitchSmith kit file');
  if (typeof value.schemaVersion !== 'number' || value.schemaVersion !== 1) return fail(typeof value.schemaVersion === 'number' && value.schemaVersion > 1 ? 'newer than this version' : 'unsupported schemaVersion');
  if (typeof value.name !== 'string') return fail('name must be text');
  if (!Array.isArray(value.members)) return fail('members must be a list');
  if (!isPlainObject(value.densities)) return fail('densities is required');
  for (const key of ['fabricGsm', 'stripGPerM'] as const) {
    const densities = value.densities[key];
    if (!isPlainObject(densities)) return fail(`densities.${key} must be an object`);
    for (const [id, n] of Object.entries(densities)) if (typeof n !== 'number' || !Number.isFinite(n) || n <= 0) return fail(`density for ${id} must be a number greater than 0`);
  }
  const members: KitMember[] = [];
  const ids = new Set<string>();
  for (const [index, raw] of value.members.entries()) {
    const prefix = `member ${index + 1}: `;
    if (!isPlainObject(raw)) return fail(`${prefix}must be an object`);
    if (typeof raw.id !== 'string' || !raw.id.trim()) return fail(`${prefix}id must be a non-empty string`);
    if (ids.has(raw.id)) return fail(`duplicate member id ${raw.id}`); ids.add(raw.id);
    if (typeof raw.label !== 'string') return fail(`${prefix}label must be text`);
    if (!Number.isInteger(raw.quantity) || (raw.quantity as number) < 1 || (raw.quantity as number) > 99) return fail(`${prefix}quantity must be a whole number from 1 to 99`);
    if (!isPlainObject(raw.project)) return fail(`${prefix}project must be an object`);
    if (typeof raw.project.generatorId !== 'string') return fail(`${prefix}project.generatorId must be text`);
    if (typeof raw.project.schemaVersion !== 'number' || !Number.isFinite(raw.project.schemaVersion)) return fail(`${prefix}project.schemaVersion must be a finite number`);
    if (!isPlainObject(raw.project.inputs)) return fail(`${prefix}project.inputs must be an object`);
    const project: KitMember['project'] = { schemaVersion: raw.project.schemaVersion, generatorId: raw.project.generatorId, inputs: { ...raw.project.inputs } };
    if (typeof raw.project.projectName === 'string') project.projectName = raw.project.projectName;
    members.push({ id: raw.id, label: raw.label, quantity: raw.quantity as number, project });
  }
  if (value.fabricWidthMm !== undefined && (typeof value.fabricWidthMm !== 'number' || !Number.isFinite(value.fabricWidthMm) || value.fabricWidthMm <= 0)) return fail('fabricWidthMm must be a number greater than 0');
  if (value.napMaterialIds !== undefined && (!Array.isArray(value.napMaterialIds) || !value.napMaterialIds.every(x => typeof x === 'string'))) return fail('napMaterialIds must be a list of strings');
  const kit: KitFile = { schemaVersion: 1, kind: 'stitchsmith-kit', name: value.name, createdAt: typeof value.createdAt === 'string' ? value.createdAt : '', updatedAt: typeof value.updatedAt === 'string' ? value.updatedAt : '', members, densities: { fabricGsm: { ...value.densities.fabricGsm as Record<string, number> }, stripGPerM: { ...value.densities.stripGPerM as Record<string, number> } } };
  if (value.fabricWidthMm !== undefined) kit.fabricWidthMm = value.fabricWidthMm as number;
  if (value.napMaterialIds !== undefined) kit.napMaterialIds = [...value.napMaterialIds as string[]];
  return { ok: true, kit };
}
export function addMember(kit: KitFile, projectJsonText: string, now = new Date().toISOString()): { ok: true; kit: KitFile } | { ok: false; error: string } {
  let raw: unknown; try { raw = JSON.parse(projectJsonText); } catch { return { ok: false, error: 'not valid JSON' }; }
  if (!isPlainObject(raw) || typeof raw.generatorId !== 'string' || typeof raw.schemaVersion !== 'number' || !Number.isFinite(raw.schemaVersion) || !isPlainObject(raw.inputs)) return { ok: false, error: 'not a saved StitchSmith project' };
  const id = raw.generatorId; const title = generatorTitle(id);
  if (!(KIT_GENERATOR_IDS as readonly string[]).includes(id)) return { ok: false, error: `${title} projects are not supported in kits yet (${id})` };
  const expected = KNOWN_SCHEMA_VERSIONS[id];
  if (raw.schemaVersion !== expected) return { ok: false, error: `${title} project file has schemaVersion ${raw.schemaVersion}; this version expects ${expected}` };
  const suffixes = kit.members.map(m => /^m(\d+)$/.exec(m.id)).filter((m): m is RegExpExecArray => m !== null).map(m => Number(m[1]));
  const project: KitMember['project'] = { schemaVersion: raw.schemaVersion, generatorId: id, inputs: { ...raw.inputs } };
  if (typeof raw.projectName === 'string') project.projectName = raw.projectName;
  const member: KitMember = { id: `m${Math.max(0, ...suffixes) + 1}`, label: typeof raw.projectName === 'string' && raw.projectName.trim() ? raw.projectName : title, quantity: 1, project };
  return { ok: true, kit: { ...kit, updatedAt: now, members: [...kit.members, member] } };
}
export function removeMember(kit: KitFile, memberId: string, now = new Date().toISOString()): KitFile { return kit.members.some(m => m.id === memberId) ? { ...kit, updatedAt: now, members: kit.members.filter(m => m.id !== memberId) } : kit; }
export function setMemberQuantity(kit: KitFile, memberId: string, quantity: number, now = new Date().toISOString()): KitFile { return !Number.isInteger(quantity) || quantity < 1 || quantity > 99 || !kit.members.some(m => m.id === memberId) ? kit : { ...kit, updatedAt: now, members: kit.members.map(m => m.id === memberId ? { ...m, quantity } : m) }; }
