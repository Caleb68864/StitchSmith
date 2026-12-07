import { fabricAreas, stripBuys, type MarkerOptions } from '../marker/plan.js';
import type { ResolvedMember } from './types.js';
import { kitSources } from './sources.js';

export interface KitShoppingStrip {
  kind: 'webbing' | 'velcro' | 'binding' | 'other'; materialId: string; widthMm: number;
  totalLengthMm: number; lengthM: number; lengthYd: number; cutCount: number; trimAfterSew: boolean; shrinkageNote: string | null;
}
export interface KitShoppingHardware { id: string; name: string; quantity: number; notes: string[]; fromMembers: string[] }
export interface KitShoppingFabric { materialId: string; areaMm2: number; areaM2: number; pieceCount: number }
export interface KitShoppingList { fabric: KitShoppingFabric[]; strips: KitShoppingStrip[]; hardware: KitShoppingHardware[] }

function stripKind(materialId: string): KitShoppingStrip['kind'] {
  const id = materialId.toLowerCase();
  if (id.startsWith('webbing')) return 'webbing';
  if (id.startsWith('velcro')) return 'velcro';
  if (id.includes('binding') || id.includes('tape')) return 'binding';
  return 'other';
}

export function buildShoppingList(members: ResolvedMember[], options?: { defaultSeamAllowance?: number }): KitShoppingList {
  const sources = kitSources(members);
  const markerOptions: Partial<MarkerOptions> = { defaultSeamAllowance: options?.defaultSeamAllowance };
  const fabric = fabricAreas(sources, markerOptions).map((row) => ({ ...row, areaM2: row.areaMm2 / 1e6 }));
  const strips = stripBuys(sources, markerOptions).map((row) => ({
    kind: stripKind(row.materialId), materialId: row.materialId, widthMm: row.widthMm,
    totalLengthMm: row.totalLengthMm, lengthM: row.lengthM, lengthYd: row.lengthYd,
    cutCount: row.cuts.reduce((sum, cut) => sum + cut.quantity, 0),
    trimAfterSew: row.trimAfterSew, shrinkageNote: row.shrinkageNote,
  })).sort((a, b) => ['webbing', 'velcro', 'binding', 'other'].indexOf(a.kind) - ['webbing', 'velcro', 'binding', 'other'].indexOf(b.kind)
    || a.materialId.localeCompare(b.materialId) || a.widthMm - b.widthMm);
  const hardwareMap = new Map<string, KitShoppingHardware>();
  for (const member of members) for (const item of member.hardware) {
    const row = hardwareMap.get(item.id) ?? { id: item.id, name: item.name, quantity: 0, notes: [], fromMembers: [] };
    row.quantity += item.quantity * member.quantity;
    if (item.notes && !row.notes.includes(item.notes)) row.notes.push(item.notes);
    if (!row.fromMembers.includes(member.id)) row.fromMembers.push(member.id);
    hardwareMap.set(item.id, row);
  }
  const hardware = [...hardwareMap.values()].sort((a, b) => a.id.localeCompare(b.id));
  return { fabric, strips, hardware };
}

function csvField(value: string | number): string {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function shoppingListCsv(list: KitShoppingList): string {
  const blocks = [
    ['Material,Pieces,Area (m2)', ...list.fabric.map((row) => [row.materialId, row.pieceCount, row.areaM2.toFixed(4)].map(csvField).join(','))],
    ['Kind,Material,Width (mm),Total length (m),Total length (yd),Cuts,Note', ...list.strips.map((row) => [row.kind, row.materialId, row.widthMm, row.lengthM.toFixed(3), row.lengthYd.toFixed(3), row.cutCount, row.shrinkageNote ?? ''].map(csvField).join(','))],
    ['Item,Name,Quantity,Notes', ...list.hardware.map((row) => [row.id, row.name, row.quantity, row.notes.join('; ')].map(csvField).join(','))],
  ];
  return blocks.map((block) => block.join('\n')).join('\n\n');
}
