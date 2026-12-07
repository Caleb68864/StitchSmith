import type { KitShoppingList } from './shopping.js';
import { stripKey } from './file.js';
import type { KitDensities } from './types.js';

export interface KitWeightLine { kind: 'fabric' | 'strip'; materialId: string; widthMm: number | null; densityKey: string; weightG: number | null }
export interface KitWeight { lines: KitWeightLine[]; totalG: number; complete: boolean; missing: string[]; hardwareExcluded: { count: number; ids: string[] }; note: string }

const WEIGHT_NOTE = 'Weight of the cut pieces and strips from the densities you entered. Bounding-box areas include seam allowance, so finished weight differs. Hardware is not included.';

function validDensity(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

export function computeKitWeight(list: KitShoppingList, densities: KitDensities): KitWeight {
  const lines: KitWeightLine[] = [];
  const missing: string[] = [];
  let totalG = 0;
  for (const fabric of list.fabric) {
    const densityKey = fabric.materialId;
    const density: unknown = densities.fabricGsm[densityKey];
    const weightG = validDensity(density) ? fabric.areaM2 * density : null;
    lines.push({ kind: 'fabric', materialId: fabric.materialId, widthMm: null, densityKey, weightG });
    if (weightG === null) missing.push(densityKey); else totalG += weightG;
  }
  for (const strip of list.strips) {
    const densityKey = stripKey(strip.materialId, strip.widthMm);
    const density: unknown = densities.stripGPerM[densityKey];
    const weightG = validDensity(density) ? strip.lengthM * density : null;
    lines.push({ kind: 'strip', materialId: strip.materialId, widthMm: strip.widthMm, densityKey, weightG });
    if (weightG === null) missing.push(densityKey); else totalG += weightG;
  }
  return {
    lines, totalG, complete: missing.length === 0, missing,
    hardwareExcluded: { count: list.hardware.reduce((sum, item) => sum + item.quantity, 0), ids: list.hardware.map((item) => item.id) },
    note: WEIGHT_NOTE,
  };
}
