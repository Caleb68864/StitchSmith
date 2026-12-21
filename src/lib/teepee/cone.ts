/**
 * Sector <-> cone maths for the teepee calculator.
 * Lengths mm, angles degrees at the API; radians inside.
 */
import type { ConeGeometry } from './types.js';

export const MIN_SECTOR_ANGLE = 120;
export const MAX_SECTOR_ANGLE = 330;

const rad = (d: number): number => (d * Math.PI) / 180;
const deg = (r: number): number => (r * 180) / Math.PI;

/** Bounding box of a sector centred on an edge, bisector square to it. */
export function sectorBox(cutRadius: number, cutAngle: number): { width: number; depth: number } {
  const half = rad(cutAngle / 2);
  if (cutAngle <= 180) {
    return { width: 2 * cutRadius * Math.sin(half), depth: cutRadius };
  }
  return { width: 2 * cutRadius, depth: cutRadius * (1 + Math.abs(Math.cos(half))) };
}

/** Largest cut radius a long x short sheet takes at this angle, and how it sits. */
export function maxCutRadius(
  sheetLong: number,
  sheetShort: number,
  cutAngle: number,
): { radius: number; rotated: boolean; limitedBy: 'along' | 'across' } {
  const { width: wf, depth: df } = sectorBox(1, cutAngle);
  const aAlong = sheetLong / wf;
  const aAcross = sheetShort / df;
  const ra = Math.min(aAlong, aAcross);
  const bAlong = sheetShort / wf;
  const bAcross = sheetLong / df;
  const rb = Math.min(bAlong, bAcross);
  if (rb > ra) {
    return { radius: rb, rotated: true, limitedBy: bAlong <= bAcross ? 'along' : 'across' };
  }
  return { radius: ra, rotated: false, limitedBy: aAlong <= aAcross ? 'along' : 'across' };
}

export interface ConeAllowances {
  hem: number;
  overlap: number;
  apexCut: number;
}

/** Null when the sector cannot close into a cone (slant <= 0, effective angle <= 0 or >= 360). */
export function coneFromSector(
  cutRadius: number,
  cutAngle: number,
  a: ConeAllowances,
): ConeGeometry | null {
  const slant = cutRadius - a.hem;
  if (!(slant > 0)) return null;
  const effRad = rad(cutAngle) - a.overlap / slant;
  if (!(effRad > 0 && effRad < 2 * Math.PI)) return null;
  if (!(a.apexCut < slant)) return null;
  const baseRadius = (slant * effRad) / (2 * Math.PI);
  const height = Math.sqrt(Math.max(0, slant * slant - baseRadius * baseRadius));
  const cone: ConeGeometry = {
    cutRadius,
    slant,
    cutAngle,
    effectiveAngle: deg(effRad),
    baseRadius,
    diameter: 2 * baseRadius,
    height,
    wallAngle: deg(Math.acos(baseRadius / slant)),
    floorArea: Math.PI * baseRadius * baseRadius,
    apexOpeningRadius: (baseRadius * a.apexCut) / slant,
    topHeight: height * (1 - a.apexCut / slant),
  };
  for (const v of Object.values(cone)) if (!Number.isFinite(v)) return null;
  return cone;
}

/** Sector for a wanted floor diameter and height. Null if either is <= 0. */
export function sectorForDiameterHeight(
  diameter: number,
  height: number,
  a: ConeAllowances,
): { cutRadius: number; cutAngle: number } | null {
  if (!(diameter > 0 && height > 0)) return null;
  const r = diameter / 2;
  const slant = Math.sqrt(r * r + height * height);
  const effRad = (2 * Math.PI * r) / slant;
  return { cutRadius: slant + a.hem, cutAngle: deg(effRad + a.overlap / slant) };
}

/** Sector for a wanted floor diameter at a chosen CUT angle. */
export function sectorForDiameterAngle(
  diameter: number,
  cutAngle: number,
  a: ConeAllowances,
): { cutRadius: number; cutAngle: number } | null {
  if (!(diameter > 0 && cutAngle > 0)) return null;
  const slant = (Math.PI * diameter + a.overlap) / rad(cutAngle);
  return { cutRadius: slant + a.hem, cutAngle };
}

/** Integer angle in [MIN, MAX] with the largest floor area whose cone height is >= minHeight; null when none reaches it. */
export function roomiestAngle(
  sheetLong: number,
  sheetShort: number,
  a: ConeAllowances,
  minHeight: number,
): number | null {
  let best: number | null = null;
  let bestArea = -Infinity;
  for (let angle = MIN_SECTOR_ANGLE; angle <= MAX_SECTOR_ANGLE; angle++) {
    const { radius } = maxCutRadius(sheetLong, sheetShort, angle);
    const cone = coneFromSector(radius, angle, a);
    if (cone && cone.height >= minHeight && cone.floorArea > bestArea) {
      best = angle;
      bestArea = cone.floorArea;
    }
  }
  return best;
}

/**
 * The angle that uses the whole sheet: the radius is half the long side and the
 * depth is the short side (the Far North "modified tipi": swing the same radius
 * from a centre moved in from the edge). cos(θ/2) = 1 − 2·short/long, clamped
 * to [180, MAX_SECTOR_ANGLE]; a sheet narrower than half its length gives 180.
 */
export function wholeTarpAngle(sheetLong: number, sheetShort: number): number {
  if (!(sheetLong > 0) || !(sheetShort > 0)) return 180;
  const c = Math.max(-1, Math.min(1, 1 - (2 * sheetShort) / sheetLong));
  const angle = (2 * Math.acos(c) * 180) / Math.PI;
  return Math.max(180, Math.min(MAX_SECTOR_ANGLE, angle));
}
