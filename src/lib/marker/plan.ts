import type { Piece } from '../pattern-engine/graph/Piece.js';
import type { Pattern } from '../pattern-engine/graph/Pattern.js';
import { bboxFromPieceWithSa } from '../pattern-engine/geometry/saBbox.js';
import { isStripPiece, stripSummary, type StripCutEntry } from '../pattern-engine/exports/cutList.js';
import { allowedRotations, grainAngleOf } from './rotations.js';
import { nest } from './nest.js';
import type { NestItem, NestResult } from './types.js';
import { buyYards, mmToMetres, mmToYards } from './yardage.js';

export interface MarkerSource { sourceId: string; label: string; pieces: Piece[]; multiplier?: number }
export interface MarkerOptions {
  widthMm: number; widthByMaterial?: Record<string, number>; gapMm?: number;
  napMaterialIds?: string[]; napPieceIds?: string[]; defaultSeamAllowance?: number;
}
export interface MarkerItem extends NestItem {
  sourceId: string; sourceLabel: string; pieceId: string; pieceName: string; materialId: string;
  instance: number; nap: boolean; grainAngleDeg: number | null;
}
export interface MaterialMarker {
  materialId: string; widthMm: number; items: MarkerItem[]; nest: NestResult;
  lengthMm: number; lengthM: number; lengthYd: number; buyYd: number; utilisation: number;
}
export interface StripBuy {
  materialId: string; widthMm: number; totalLengthMm: number; lengthM: number; lengthYd: number; buyYd: number;
  cuts: StripCutEntry['cuts']; trimAfterSew: boolean; shrinkageNote: string | null;
}
export interface MarkerPlan { materials: MaterialMarker[]; strips: StripBuy[]; warnings: string[]; complete: boolean }
export type MarkerResult = { ok: true; plan: MarkerPlan } | { ok: false; error: string };

interface Prepared { items: MarkerItem[]; strips: Piece[] }

function prepare(sources: MarkerSource[], options: Partial<MarkerOptions>): Prepared {
  const items: MarkerItem[] = [];
  const strips: Piece[] = [];
  const defaultSa = options.defaultSeamAllowance ?? 0;
  for (const source of sources) for (const piece of source.pieces) {
    const bbox = bboxFromPieceWithSa(piece, defaultSa);
    if (isStripPiece(piece, bbox)) {
      strips.push({ ...piece, quantity: piece.quantity * (source.multiplier ?? 1) });
      continue;
    }
    const materialId = piece.materialId ?? 'unspecified';
    const nap = options.napMaterialIds?.includes(materialId) === true || options.napPieceIds?.includes(piece.id) === true;
    const grainAngleDeg = grainAngleOf(piece);
    const count = piece.quantity * (source.multiplier ?? 1) * (piece.mirror && !piece.cutOnFold ? 2 : 1);
    for (let instance = 1; instance <= count; instance++) items.push({
      key: `${source.sourceId}/${piece.id}#${instance}`, sourceId: source.sourceId, sourceLabel: source.label,
      pieceId: piece.id, pieceName: piece.name, materialId, instance, nap, grainAngleDeg,
      wMm: bbox.width * (piece.cutOnFold ? 2 : 1), hMm: bbox.height,
      rotationsDeg: allowedRotations({ grainAngleDeg, nap }),
    });
  }
  return { items, strips };
}

function toStripBuys(sources: MarkerSource[], options: Partial<MarkerOptions>): StripBuy[] {
  const pieces = prepare(sources, options).strips;
  const summary = stripSummary({ id: 'marker', name: 'marker', pieces } as Pattern);
  return summary.map((entry) => ({ ...entry, lengthM: mmToMetres(entry.totalLengthMm), lengthYd: mmToYards(entry.totalLengthMm), buyYd: buyYards(entry.totalLengthMm) }));
}

export function planMarker(sources: MarkerSource[], options: MarkerOptions): MarkerResult {
  if (!Number.isFinite(options.widthMm) || options.widthMm <= 0) return { ok: false, error: 'fabric width must be a positive number of millimetres' };
  const { items } = prepare(sources, options);
  const groups = new Map<string, MarkerItem[]>();
  for (const item of items) groups.set(item.materialId, [...(groups.get(item.materialId) ?? []), item]);
  const materials: MaterialMarker[] = [];
  const warnings: string[] = [];
  let complete = true;
  for (const materialId of [...groups.keys()].sort()) {
    let widthMm = options.widthByMaterial?.[materialId] ?? options.widthMm;
    if (!Number.isFinite(widthMm) || widthMm <= 0) {
      warnings.push(`invalid width override for ${materialId}; using ${options.widthMm} mm`);
      widthMm = options.widthMm;
    }
    const materialItems = groups.get(materialId) ?? [];
    const result = nest(materialItems, widthMm, options.gapMm ?? 0);
    for (const unplaced of result.unplaced) {
      const item = materialItems.find((candidate) => candidate.key === unplaced.key);
      warnings.push(`piece ${item?.pieceId ?? unplaced.key} (${item?.sourceLabel ?? 'unknown'}) ${unplaced.reason}`);
      complete = false;
    }
    materials.push({ materialId, widthMm, items: materialItems, nest: result, lengthMm: result.lengthMm,
      lengthM: mmToMetres(result.lengthMm), lengthYd: mmToYards(result.lengthMm), buyYd: buyYards(result.lengthMm), utilisation: result.utilisation });
  }
  return { ok: true, plan: { materials, strips: toStripBuys(sources, options), warnings, complete } };
}

export function fabricAreas(sources: MarkerSource[], options: Partial<MarkerOptions> = {}): { materialId: string; areaMm2: number; pieceCount: number }[] {
  const totals = new Map<string, { areaMm2: number; pieceCount: number }>();
  for (const item of prepare(sources, options).items) {
    const current = totals.get(item.materialId) ?? { areaMm2: 0, pieceCount: 0 };
    current.areaMm2 += item.wMm * item.hMm; current.pieceCount++;
    totals.set(item.materialId, current);
  }
  return [...totals].sort(([a], [b]) => a.localeCompare(b)).map(([materialId, value]) => ({ materialId, ...value }));
}

export function stripBuys(sources: MarkerSource[], options: Partial<MarkerOptions> = {}): StripBuy[] {
  return toStripBuys(sources, options);
}

export function nestItemsOf(marker: MaterialMarker): NestItem[] {
  return marker.items.map(({ key, wMm, hMm, rotationsDeg }) => ({ key, wMm, hMm, rotationsDeg }));
}
