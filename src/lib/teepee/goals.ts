/**
 * Goal options for a single tarp and saved-tarp checks (spec v2.2).
 * Lengths mm, angles degrees.
 */
import {
  MAX_SECTOR_ANGLE,
  MIN_SECTOR_ANGLE,
  coneFromSector,
  maxCutRadius,
  roomiestAngle,
  sectorBox,
  type ConeAllowances,
} from './cone.js';
import type { ConeGeometry, SavedTarp, SavedTarpCheck, TarpGoalId, TarpGoalOption } from './types.js';

/** Walls shallower than this shed rain badly; same threshold as the `shallow-wall` warning. */
export const MIN_WALL_ANGLE = 35;

const pos = (v: number): boolean => Number.isFinite(v) && v > 0;

/** Share of the sheet outside the sector, 0-100. */
export function wastePercent(sheetLong: number, sheetShort: number, cutRadius: number, cutAngle: number): number {
  const sheet = sheetLong * sheetShort;
  if (!pos(sheet) || !Number.isFinite(cutRadius) || !Number.isFinite(cutAngle)) return 0;
  const area = ((cutAngle * Math.PI) / 180 / 2) * cutRadius * cutRadius;
  return 100 * (1 - area / sheet);
}

function coneAt(long: number, short: number, angle: number, a: ConeAllowances): ConeGeometry | null {
  return coneFromSector(maxCutRadius(long, short, angle).radius, angle, a);
}

/** Help under the sector-angle slider. The slider reaches down to 120 degrees, where the cone is taller still. */
export const SECTOR_ANGLE_HELP =
  '180° is the classic semicircle. Smaller angles are steeper and taller with a smaller floor; larger angles are lower and wider.';

export function tarpGoalOptions(
  sideA: number,
  sideB: number,
  a: ConeAllowances,
  personHeight: number,
): TarpGoalOption[] {
  const meta: Array<{ id: TarpGoalId; title: string; note: string }> = [
    { id: 'biggest-floor', title: 'Biggest floor', note: 'Most floor the tarp gives while the walls still shed rain; low.' },
    { id: 'tallest', title: 'Tallest', note: 'The classic half circle: the highest peak among the 180° and wider cuts, the smallest floor of those.' },
    { id: 'standing', title: 'Best standing room', note: 'The largest floor that still lets the tallest person stand upright.' },
  ];
  const long = Math.max(sideA, sideB);
  const short = Math.min(sideA, sideB);
  const valid = pos(sideA) && pos(sideB);

  const angles: Array<number | null> = [null, null, null];
  if (valid) {
    let bestArea = -Infinity;
    let bestHeight = -Infinity;
    for (let angle = MIN_SECTOR_ANGLE; angle <= MAX_SECTOR_ANGLE; angle++) {
      const cone = coneAt(long, short, angle, a);
      if (!cone) continue;
      if (cone.wallAngle >= MIN_WALL_ANGLE && cone.floorArea > bestArea) {
        bestArea = cone.floorArea;
        angles[0] = angle;
      }
      if (angle >= 180 && cone.height > bestHeight) {
        bestHeight = cone.height;
        angles[1] = angle;
      }
    }
    angles[2] = Number.isFinite(personHeight) ? roomiestAngle(long, short, a, personHeight + 150) : null;
  }

  return meta.map((m, i) => {
    const angle = angles[i];
    const cone = angle === null ? null : coneAt(long, short, angle, a);
    if (angle === null || !cone) return { ...m, angle: null, cone: null, wastePercent: null };
    return { ...m, angle, cone, wastePercent: wastePercent(long, short, cone.cutRadius, angle) };
  });
}

export function checkSavedTarp(tarp: SavedTarp, cutRadius: number, cutAngle: number): SavedTarpCheck {
  const none = { tarp, fits: false, sparePercent: 0, shortLong: 0, shortShort: 0 };
  if (!pos(tarp.width) || !pos(tarp.length) || !pos(cutRadius) || !pos(cutAngle)) return none;
  const long = Math.max(tarp.width, tarp.length);
  const short = Math.min(tarp.width, tarp.length);
  const box = sectorBox(cutRadius, cutAngle);
  const minLong = Math.max(box.width, box.depth);
  const minShort = Math.min(box.width, box.depth);
  const fits = maxCutRadius(long, short, cutAngle).radius >= cutRadius - 1e-6;
  if (fits) {
    return { tarp, fits, sparePercent: 100 * (1 - (minShort * minLong) / (long * short)), shortLong: 0, shortShort: 0 };
  }
  return { tarp, fits, sparePercent: 0, shortLong: Math.max(0, minLong - long), shortShort: Math.max(0, minShort - short) };
}
