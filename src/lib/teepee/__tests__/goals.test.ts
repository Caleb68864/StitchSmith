import { maxCutRadius, coneFromSector } from '../cone.js';
import { SECTOR_ANGLE_HELP } from '../goals.js';
import { describe, expect, it } from 'vitest';
import { MIN_WALL_ANGLE, checkSavedTarp, tarpGoalOptions, wastePercent } from '../goals.js';
import { sectorForDiameterHeight } from '../cone.js';
import { MM_PER_FT, type SavedTarp } from '../types.js';

const FT = MM_PER_FT;
/** The page defaults: no hem, 6 in of overlap, no apex cut. */
const A = { hem: 0, overlap: 152.4, apexCut: 0 };
const SIX_FT = 1828.8;

describe('wastePercent', () => {
  it('is the share of the sheet outside the sector', () => {
    // Semicircle R 10 ft on 16 × 20 ft: 1 − (π·100/2)/320
    expect(wastePercent(20 * FT, 16 * FT, 10 * FT, 180)).toBeCloseTo(50.913, 2);
    // Full use of the long edge at 240°: 1 − (240/360·π·100)/320
    expect(wastePercent(20 * FT, 16 * FT, 10 * FT, 240)).toBeCloseTo(34.55, 2);
  });
});

describe('tarpGoalOptions on a 16 × 20 ft tarp for a 6 ft person', () => {
  const options = tarpGoalOptions(20 * FT, 16 * FT, A, SIX_FT);

  it('offers the three options in order', () => {
    expect(options.map((o) => o.id)).toEqual(['biggest-floor', 'tallest', 'standing']);
    expect(options.map((o) => o.title)).toEqual(['Biggest floor', 'Tallest', 'Best standing room']);
    for (const o of options) expect(o.note.length).toBeGreaterThan(10);
  });

  it('biggest floor: 298°, 14.10 ft across, 4.95 ft high, 156.2 sq ft, 39.7 % waste', () => {
    const o = options[0];
    expect(o.angle).toBe(298);
    expect(o.cone!.cutRadius).toBeCloseTo(2625.935, 2);
    expect(o.cone!.diameter).toBeCloseTo(4298.870, 2);
    expect(o.cone!.height).toBeCloseTo(1508.463, 2);
    expect(o.cone!.floorArea / (FT * FT)).toBeCloseTo(156.23, 2);
    expect(o.cone!.wallAngle).toBeGreaterThanOrEqual(MIN_WALL_ANGLE);
    expect(o.cone!.wallAngle).toBeCloseTo(35.061, 2);
    expect(o.wastePercent).toBeCloseTo(39.68, 2);
  });

  it('tallest: the 180° half circle, 9.84 ft across, 8.71 ft high, 76.1 sq ft, 50.9 % waste', () => {
    const o = options[1];
    expect(o.angle).toBe(180);
    expect(o.cone!.cutRadius).toBeCloseTo(3048, 3);
    expect(o.cone!.diameter).toBeCloseTo(2999.490, 2);
    expect(o.cone!.height).toBeCloseTo(2653.501, 2);
    expect(o.cone!.floorArea / (FT * FT)).toBeCloseTo(76.06, 2);
    expect(o.wastePercent).toBeCloseTo(50.91, 2);
  });

  it('best standing room: 254°, 13.94 ft across, 7.16 ft high, 152.5 sq ft, 30.9 % waste', () => {
    const o = options[2];
    expect(o.angle).toBe(254);
    expect(o.cone!.cutRadius).toBeCloseTo(3044.546, 2);
    expect(o.cone!.diameter).toBeCloseTo(4247.683, 2);
    expect(o.cone!.height).toBeCloseTo(2181.412, 2);
    expect(o.cone!.height).toBeGreaterThanOrEqual(SIX_FT + 150);
    expect(o.cone!.floorArea / (FT * FT)).toBeCloseTo(152.53, 2);
    expect(o.wastePercent).toBeCloseTo(30.89, 2);
  });

  it('a taller person gets a narrower, taller cut', () => {
    const tall = tarpGoalOptions(20 * FT, 16 * FT, A, 7 * FT)[2];
    expect(tall.angle!).toBeLessThan(254);
    expect(tall.cone!.height).toBeGreaterThanOrEqual(7 * FT + 150);
  });

  it('says so when nobody can stand in the tarp', () => {
    const small = tarpGoalOptions(8 * FT, 6 * FT, A, SIX_FT);
    expect(small[2].angle).toBeNull();
    expect(small[2].cone).toBeNull();
    expect(small[2].wastePercent).toBeNull();
    expect(small[0].angle).not.toBeNull();
    expect(small[1].angle).not.toBeNull();
  });

  it('accepts the sides in either order and never returns NaN', () => {
    const swapped = tarpGoalOptions(16 * FT, 20 * FT, A, SIX_FT);
    expect(swapped.map((o) => o.angle)).toEqual([298, 180, 254]);
    for (const o of tarpGoalOptions(NaN, 16 * FT, A, SIX_FT)) {
      expect(o.angle).toBeNull();
      expect(o.cone).toBeNull();
    }
  });
});

describe('build to a size: 8 ft wide (floor diameter), 7 ft tall', () => {
  const sector = sectorForDiameterHeight(8 * FT, 7 * FT, A)!;
  const tarp = (label: string, w: number, l: number): SavedTarp => ({ id: label, label, width: w * FT, length: l * FT });

  it('needs an 8.06 ft string and a 182.16° cut: a sheet of 8.21 × 16.12 ft', () => {
    expect(sector.cutRadius).toBeCloseTo(2457.376, 2);
    expect(sector.cutAngle).toBeCloseTo(182.1634, 3);
  });

  it('your 16 × 20 works with 58.6 % spare', () => {
    const c = checkSavedTarp(tarp('16x20 brown', 16, 20), sector.cutRadius, sector.cutAngle);
    expect(c.fits).toBe(true);
    expect(c.sparePercent).toBeCloseTo(58.61, 2);
    expect(c.shortLong).toBe(0);
    expect(c.shortShort).toBe(0);
  });

  it('a 10 × 20 works with 33.8 % spare', () => {
    const c = checkSavedTarp(tarp('10x20', 10, 20), sector.cutRadius, sector.cutAngle);
    expect(c.fits).toBe(true);
    expect(c.sparePercent).toBeCloseTo(33.77, 2);
  });

  it('a 10 × 12 is too small by 49.5 in on the long side only', () => {
    const c = checkSavedTarp(tarp('10x12', 10, 12), sector.cutRadius, sector.cutAngle);
    expect(c.fits).toBe(false);
    expect(c.sparePercent).toBe(0);
    expect(c.shortLong / 25.4).toBeCloseTo(49.494, 2);
    expect(c.shortShort).toBe(0);
  });

  it('an 8 × 16 is too small by 1.49 in long and 2.57 in short', () => {
    const c = checkSavedTarp(tarp('8x16', 8, 16), sector.cutRadius, sector.cutAngle);
    expect(c.fits).toBe(false);
    expect(c.shortLong / 25.4).toBeCloseTo(1.494, 2);
    expect(c.shortShort / 25.4).toBeCloseTo(2.573, 2);
  });

  it('takes a saved tarp stored with its sides the other way round', () => {
    const c = checkSavedTarp({ id: 'x', label: 'x', width: 20 * FT, length: 16 * FT }, sector.cutRadius, sector.cutAngle);
    expect(c.fits).toBe(true);
    expect(c.sparePercent).toBeCloseTo(58.61, 2);
  });
});

describe('sector angle help', () => {
  it('does not call 180 degrees the tallest cut: the slider goes down to 120 and that is taller', () => {
    const tall = (angle: number) => {
      const sheet = { long: 6096, short: 4876.8 };
      const r = maxCutRadius(sheet.long, sheet.short, angle).radius;
      return coneFromSector(r, angle, { hem: 0, overlap: 0, apexCut: 0 })!.height;
    };
    expect(tall(120)).toBeGreaterThan(tall(180));
    expect(SECTOR_ANGLE_HELP).not.toMatch(/tallest/i);
  });
});
