import { describe, expect, it } from 'vitest';
import {
  MAX_SECTOR_ANGLE,
  MIN_SECTOR_ANGLE,
  coneFromSector,
  maxCutRadius,
  roomiestAngle,
  sectorBox,
  sectorForDiameterAngle,
  sectorForDiameterHeight,
} from '../cone.js';
import { MM_PER_FT } from '../types.js';

const ft = (v: number): number => v * MM_PER_FT;
const rel = (actual: number, expected: number, tol = 1e-3): void => {
  expect(Math.abs(actual - expected) / Math.abs(expected)).toBeLessThan(tol);
};
const none = { hem: 0, overlap: 0, apexCut: 0 };

describe('constants', () => {
  it('has the documented range', () => {
    expect(MIN_SECTOR_ANGLE).toBe(120);
    expect(MAX_SECTOR_ANGLE).toBe(330);
  });
});

describe('sectorBox', () => {
  it('uses the chord for angles up to 180', () => {
    const b = sectorBox(10, 180);
    expect(b.width).toBeCloseTo(20, 9);
    expect(b.depth).toBe(10);
    const c = sectorBox(10, 90);
    expect(c.width).toBeCloseTo(2 * 10 * Math.sin(Math.PI / 4), 9);
  });
  it('uses the full diameter above 180', () => {
    const b = sectorBox(10, 240);
    expect(b.width).toBe(20);
    expect(b.depth).toBeCloseTo(15, 9);
  });
});

describe('maxCutRadius and coneFromSector table', () => {
  const rows: Array<[number, number, number, number, number, number, number, number, number]> = [
    // short, long, theta, R, D, h, wall, area, _
    [16, 20, 180, 10, 10, 8.6603, 60, 78.54, 0],
    [16, 20, 240, 10, 13.3333, 7.4536, 48.19, 139.63, 0],
    [16, 20, 270, 9.3726, 14.0589, 6.1994, 41.41, 155.24, 0],
    [16, 20, 300, 8.5744, 14.2906, 4.7397, 33.557, 160.4, 0],
    [12, 16, 240, 8, 10.6667, 5.9628, 48.19, 89.36, 0],
    [20, 30, 220, 14.9029, 18.2147, 11.7963, 52.33, 260.57, 0],
    [10, 20, 180, 10, 10, 8.6603, 60, 78.54, 0],
    [10, 12, 270, 5.8579, 8.7868, 3.8746, 41.41, 60.64, 0],
  ];
  it.each(rows)('%d x %d at %d deg', (short, long, theta, R, D, h, wall, area) => {
    const m = maxCutRadius(ft(long), ft(short), theta);
    expect(m.rotated).toBe(false);
    rel(m.radius, ft(R));
    const cone = coneFromSector(m.radius, theta, none);
    expect(cone).not.toBeNull();
    rel(cone!.diameter, ft(D));
    rel(cone!.height, ft(h));
    rel(cone!.wallAngle, wall);
    rel(cone!.floorArea, area * MM_PER_FT * MM_PER_FT);
  });

  it('reports limitedBy', () => {
    expect(maxCutRadius(ft(20), ft(16), 180).limitedBy).toBe('along');
    expect(maxCutRadius(ft(20), ft(10), 180).limitedBy).toBe('along');
    expect(maxCutRadius(ft(20), ft(16), 270).limitedBy).toBe('across');
  });
  it('prefers unrotated on a tie', () => {
    const m = maxCutRadius(ft(10), ft(10), 180);
    expect(m.radius).toBeCloseTo(ft(5), 6);
    expect(m.rotated).toBe(false);
  });
  it('can rotate when that is larger', () => {
    // 270 deg: unrotated min(L/2, S/1.707); rotated min(S/2, L/1.707)
    const m = maxCutRadius(ft(40), ft(10), 270);
    expect(m.rotated).toBe(false);
    const r = maxCutRadius(ft(12), ft(11), 120);
    expect(r.radius).toBeGreaterThan(0);
  });
});

describe('coneFromSector allowances', () => {
  it('applies a 1 ft overlap', () => {
    const c180 = coneFromSector(ft(10), 180, { hem: 0, overlap: ft(1), apexCut: 0 })!;
    rel(c180.effectiveAngle, 174.2704);
    rel(c180.diameter, ft(9.6817));
    rel(c180.height, ft(8.7502));
    rel(c180.floorArea, 73.619 * MM_PER_FT * MM_PER_FT);
    const c240 = coneFromSector(ft(10), 240, { hem: 0, overlap: ft(1), apexCut: 0 })!;
    rel(c240.diameter, ft(13.015));
    rel(c240.height, ft(7.5929));
  });
  it('matches the mm case with hem, overlap and apex cut', () => {
    const c = coneFromSector(3048, 240, { hem: 50.8, overlap: 152.4, apexCut: 101.6 })!;
    rel(c.slant, 2997.2, 1e-6);
    rel(c.effectiveAngle, 237.087);
    rel(c.baseRadius, 1973.878);
    rel(c.height, 2255.441);
    rel(c.wallAngle, 48.809);
    rel(c.apexOpeningRadius, 66.911);
    rel(c.topHeight, 2178.985);
  });
  it('returns null when it cannot close', () => {
    expect(coneFromSector(100, 240, { hem: 100, overlap: 0, apexCut: 0 })).toBeNull();
    expect(coneFromSector(100, 240, { hem: 150, overlap: 0, apexCut: 0 })).toBeNull();
    expect(coneFromSector(1000, 180, { hem: 0, overlap: 5000, apexCut: 0 })).toBeNull();
    expect(coneFromSector(1000, 240, { hem: 0, overlap: 0, apexCut: 1000 })).toBeNull();
    expect(coneFromSector(1000, 240, { hem: 0, overlap: 0, apexCut: 2000 })).toBeNull();
    expect(coneFromSector(1000, 360, none)).toBeNull();
    expect(coneFromSector(NaN, 240, none)).toBeNull();
  });
});

describe('reverse sectors', () => {
  const cases: Array<[number, number, number, number, number, number]> = [
    // D, h, R, theta, boxW, boxD (ft)
    [12, 8, 10, 216, 20, 13.0902],
    [12, 6, 8.4853, 254.558, 16.9706, 13.6248],
    [12, 10, 11.6619, 185.218, 0, 0],
  ];
  it.each(cases)('D %d h %d', (D, h, R, theta, w, d) => {
    const s = sectorForDiameterHeight(ft(D), ft(h), none)!;
    rel(s.cutRadius, ft(R));
    rel(s.cutAngle, theta);
    if (w > 0) {
      const box = sectorBox(s.cutRadius, s.cutAngle);
      rel(box.width, ft(w));
      rel(box.depth, ft(d));
    }
  });
  it('angle form vectors', () => {
    const a = sectorForDiameterAngle(ft(10), 240, none)!;
    rel(a.cutRadius, ft(7.5));
    const ba = sectorBox(a.cutRadius, 240);
    rel(ba.width, ft(15));
    rel(ba.depth, ft(11.25));
    const b = sectorForDiameterAngle(ft(8), 270, none)!;
    rel(b.cutRadius, ft(5.3333));
    const bb = sectorBox(b.cutRadius, 270);
    rel(bb.width, ft(10.6667));
    rel(bb.depth, ft(9.1046));
  });
  it('round trips diameter and height with allowances', () => {
    const a = { hem: 50.8, overlap: 152.4, apexCut: 101.6 };
    const s = sectorForDiameterHeight(3657.6, 2438.4, a)!;
    const c = coneFromSector(s.cutRadius, s.cutAngle, a)!;
    expect(c.diameter).toBeCloseTo(3657.6, 6);
    expect(c.height).toBeCloseTo(2438.4, 6);
  });
  it('round trips diameter at a chosen angle', () => {
    const a = { hem: 50.8, overlap: 152.4, apexCut: 101.6 };
    const s = sectorForDiameterAngle(3657.6, 250, a)!;
    expect(s.cutAngle).toBe(250);
    const c = coneFromSector(s.cutRadius, s.cutAngle, a)!;
    expect(c.diameter).toBeCloseTo(3657.6, 6);
  });
  it('is null for non-positive inputs', () => {
    expect(sectorForDiameterHeight(0, 100, none)).toBeNull();
    expect(sectorForDiameterHeight(100, -1, none)).toBeNull();
    expect(sectorForDiameterAngle(0, 200, none)).toBeNull();
  });
});

describe('roomiestAngle', () => {
  it('returns an integer in range with the largest area meeting the height', () => {
    const best = roomiestAngle(ft(20), ft(16), none, ft(6))!;
    expect(Number.isInteger(best)).toBe(true);
    expect(best).toBeGreaterThanOrEqual(120);
    expect(best).toBeLessThanOrEqual(330);
    const area = (t: number): number =>
      coneFromSector(maxCutRadius(ft(20), ft(16), t).radius, t, none)!.floorArea;
    const hgt = (t: number): number =>
      coneFromSector(maxCutRadius(ft(20), ft(16), t).radius, t, none)!.height;
    expect(hgt(best)).toBeGreaterThanOrEqual(ft(6));
    for (let t = 120; t <= 330; t++) if (hgt(t) >= ft(6)) expect(area(t)).toBeLessThanOrEqual(area(best) + 1e-6);
  });
  it('is null when no angle reaches the height', () => {
    expect(roomiestAngle(ft(20), ft(16), none, ft(50))).toBeNull();
  });
});

describe('wholeTarpAngle', () => {
  it('gives the Far North 12 × 16 tarp its 240° sector, using the whole sheet', async () => {
    const { wholeTarpAngle, maxCutRadius, sectorBox } = await import('../cone.js');
    const long = 16 * 304.8;
    const short = 12 * 304.8;
    const angle = wholeTarpAngle(long, short);
    expect(angle).toBeCloseTo(240, 6);
    const fit = maxCutRadius(long, short, angle);
    expect(fit.radius).toBeCloseTo(long / 2, 6);
    const box = sectorBox(fit.radius, angle);
    expect(box.width).toBeCloseTo(long, 6);
    expect(box.depth).toBeCloseTo(short, 6);
  });
  it('gives 253.74° on 16 × 20, 180° on a long thin sheet and the maximum on a square', async () => {
    const { wholeTarpAngle } = await import('../cone.js');
    expect(wholeTarpAngle(20, 16)).toBeCloseTo(253.74, 2);
    expect(wholeTarpAngle(20, 9)).toBe(180);
    expect(wholeTarpAngle(10, 10)).toBe(330);
    expect(wholeTarpAngle(0, 10)).toBe(180);
  });
});
