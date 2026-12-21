/** Display formatting and unit conversion. Internal lengths are mm. */
import { MM_PER_FT, MM_PER_IN, type TeepeeUnits } from './types.js';

type Size = 'big' | 'small';

/** Fixed decimals with trailing zeros dropped. */
function trim(v: number, decimals: number): string {
  return String(Number(v.toFixed(decimals)));
}

function mmPerUnit(units: TeepeeUnits, size: Size): number {
  if (units === 'ft') return size === 'big' ? MM_PER_FT : MM_PER_IN;
  return size === 'big' ? 1000 : 10;
}

export function unitLabel(units: TeepeeUnits, size: Size): string {
  if (units === 'ft') return size === 'big' ? 'ft' : 'in';
  return size === 'big' ? 'm' : 'cm';
}

export function toDisplay(mm: number, units: TeepeeUnits, size: Size): number {
  return Math.round((mm / mmPerUnit(units, size)) * 1e4) / 1e4;
}

export function fromDisplay(v: number, units: TeepeeUnits, size: Size): number {
  return v * mmPerUnit(units, size);
}

export function formatLength(mm: number, units: TeepeeUnits, size: Size = 'big'): string {
  if (!Number.isFinite(mm)) return 'n/a';
  if (units === 'ft') {
    if (size === 'small') return `${trim(mm / MM_PER_IN, 2)} in`;
    // Under a foot reads better in inches; a whole number of feet needs no feet-and-inches echo.
    if (Math.abs(mm) < MM_PER_FT - 1e-6) return `${trim(mm / MM_PER_IN, 2)} in`;
    const decimal = `${trim(mm / MM_PER_FT, 2)} ft`;
    if (Math.abs(mm / MM_PER_FT - Math.round(mm / MM_PER_FT)) < 0.005) return decimal;
    const sign = mm < 0 ? '-' : '';
    const totalIn = Math.round(Math.abs(mm) / MM_PER_IN);
    const feet = Math.floor(totalIn / 12);
    return `${decimal} (${sign}${feet}′ ${totalIn % 12}″)`;
  }
  return size === 'big' ? `${trim(mm / 1000, 2)} m` : `${trim(mm / 10, 1)} cm`;
}

export function formatArea(mm2: number, units: TeepeeUnits): string {
  if (!Number.isFinite(mm2)) return 'n/a';
  return units === 'ft'
    ? `${(mm2 / (MM_PER_FT * MM_PER_FT)).toFixed(1)} sq ft`
    : `${(mm2 / 1e6).toFixed(2)} m²`;
}

export function formatAngle(deg: number): string {
  return Number.isFinite(deg) ? `${deg.toFixed(1)}°` : 'n/a';
}
