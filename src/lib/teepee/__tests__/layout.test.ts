import { describe, expect, it } from 'vitest';
import { coneFromSector, maxCutRadius } from '../cone.js';
import { joinSheets, layoutSector, leftovers, coneToSheet } from '../layout.js';
import { MM_PER_FT } from '../types.js';

const ft = (v: number): number => v * MM_PER_FT;
const none = { hem: 0, overlap: 0, apexCut: 0 };
const sheet1620 = joinSheets(ft(16), ft(20), 1, 'long', 12.7);

describe('joinSheets', () => {
  it('returns a single tarp sorted', () => {
    expect(joinSheets(ft(20), ft(16), 1, 'short', 12.7)).toEqual({
      long: ft(20), short: ft(16), seamsOn: null, seamOffsets: [],
    });
  });
  it('joins 16 x 20 x2 along long edges', () => {
    const s = joinSheets(ft(16), ft(20), 2, 'long', 12.7);
    expect(s.long).toBeCloseTo(9728.2, 6);
    expect(s.short).toBeCloseTo(6096, 6);
    expect(s.seamsOn).toBe('long');
    expect(s.seamOffsets).toHaveLength(1);
    expect(s.seamOffsets[0]).toBeCloseTo(4864.1, 6);
  });
  it('joins 10 x 12 x2 along long edges with no allowance', () => {
    const s = joinSheets(ft(10), ft(12), 2, 'long', 0);
    expect(s.long).toBeCloseTo(6096, 6);
    expect(s.short).toBeCloseTo(3657.6, 6);
    expect(s.seamsOn).toBe('long');
    expect(s.seamOffsets[0]).toBeCloseTo(3048, 6);
  });
  it('joins along short edges and puts three seams in order', () => {
    const s = joinSheets(1000, 2000, 3, 'short', 10);
    expect(s.long).toBeCloseTo(6000 - 40, 9);
    expect(s.short).toBe(1000);
    expect(s.seamsOn).toBe('long');
    expect(s.seamOffsets).toEqual([2000 - 10, 4000 - 30]);
  });
  it('reports seamsOn short when the joined dimension is the smaller', () => {
    const s = joinSheets(1000, 4000, 2, 'long', 0);
    expect(s.long).toBe(4000);
    expect(s.short).toBe(2000);
    expect(s.seamsOn).toBe('short');
  });
  it('treats a tie as long', () => {
    expect(joinSheets(1000, 2000, 2, 'long', 0).seamsOn).toBe('long');
  });
});

describe('layoutSector', () => {
  const place240 = maxCutRadius(sheet1620.long, sheet1620.short, 240);
  it('places a 240 degree sector', () => {
    const l = layoutSector(sheet1620, ft(10), 240, place240);
    expect(l.apex.x).toBeCloseTo(3048, 3);
    expect(l.apex.y).toBeCloseTo(1524, 3);
    expect(l.edgeB.x).toBeCloseTo(5687.645, 2);
    expect(l.edgeB.y).toBeCloseTo(0, 3);
    expect(l.edgeA.x).toBeCloseTo(408.355, 2);
    expect(l.edgeA.y).toBeCloseTo(0, 3);
    expect(l.box.width).toBeCloseTo(6096, 3);
    expect(l.box.depth).toBeCloseTo(4572, 3);
    expect(l.sheetAlong).toBe(sheet1620.long);
    expect(l.sheetAcross).toBe(sheet1620.short);
    expect(l.seams).toEqual([]);
  });
  it('places a 180 degree sector on the edge', () => {
    const l = layoutSector(sheet1620, ft(10), 180, { rotated: false, limitedBy: 'along' });
    expect(l.apex.x).toBeCloseTo(3048, 3);
    expect(l.apex.y).toBe(0);
    expect(l.edgeB.x).toBeCloseTo(6096, 3);
    expect(l.edgeB.y).toBeCloseTo(0, 3);
    expect(l.edgeA.x).toBeCloseTo(0, 3);
  });
  it('maps seams to across/along depending on the base edge', () => {
    const joined = joinSheets(ft(16), ft(20), 2, 'long', 12.7);
    const plain = layoutSector(joined, ft(10), 180, { rotated: false, limitedBy: 'along' });
    expect(plain.seams).toEqual([{ axis: 'across', offset: joined.seamOffsets[0] }]);
    const rot = layoutSector(joined, ft(10), 180, { rotated: true, limitedBy: 'along' });
    expect(rot.seams).toEqual([{ axis: 'along', offset: joined.seamOffsets[0] }]);
    expect(rot.sheetAlong).toBe(joined.short);
    const shortSeam = joinSheets(1000, 4000, 2, 'long', 0);
    const l = layoutSector(shortSeam, 500, 180, { rotated: true, limitedBy: 'along' });
    expect(l.seams[0].axis).toBe('across');
  });
});

describe('coneToSheet', () => {
  it('maps bearing 90 on the 16 x 20 default', () => {
    const l = layoutSector(sheet1620, ft(10), 240, maxCutRadius(sheet1620.long, sheet1620.short, 240));
    const cone = coneFromSector(ft(10), 240, none)!;
    const p = coneToSheet(l, cone, 90, 1104.9);
    expect(p.x).toBeCloseTo(4004.871, 2);
    expect(p.y).toBeCloseTo(2076.45, 2);
  });
  it('puts bearing 0 on edge B and wraps negative bearings', () => {
    const l = layoutSector(sheet1620, ft(10), 240, maxCutRadius(sheet1620.long, sheet1620.short, 240));
    const cone = coneFromSector(ft(10), 240, none)!;
    const p = coneToSheet(l, cone, 0, ft(10));
    expect(p.x).toBeCloseTo(l.edgeB.x, 6);
    expect(p.y).toBeCloseTo(l.edgeB.y, 6);
    const q = coneToSheet(l, cone, -270, 1000);
    const r = coneToSheet(l, cone, 90, 1000);
    expect(q.x).toBeCloseTo(r.x, 9);
    const o = coneToSheet(l, cone, 360, ft(10));
    expect(o.x).toBeCloseTo(l.edgeB.x, 6);
  });
  it('takes the overlap on the edge A side', () => {
    const a = { hem: 0, overlap: ft(1), apexCut: 0 };
    const cone = coneFromSector(ft(10), 240, a)!;
    const l = layoutSector(sheet1620, ft(10), 240, maxCutRadius(sheet1620.long, sheet1620.short, 240));
    const end = coneToSheet(l, cone, 359.999999, ft(10));
    const ang = Math.atan2(end.y - l.apex.y, end.x - l.apex.x) * 180 / Math.PI;
    expect((ang + 360) % 360).toBeCloseTo((90 - 120 + cone.effectiveAngle + 360) % 360, 3);
  });
});

describe('leftovers', () => {
  it('lists the 240 degree pieces', () => {
    const cone = coneFromSector(ft(10), 240, none)!;
    const l = layoutSector(sheet1620, ft(10), 240, maxCutRadius(sheet1620.long, sheet1620.short, 240));
    const out = leftovers(l, cone);
    expect(out.map((o) => o.id)).toEqual(['far-strip', 'mouth-wedge', 'corners']);
    const far = out[0];
    expect(far.width).toBeCloseTo(6096, 3);
    expect(far.length).toBeCloseTo(304.8, 3);
    expect(far.count).toBe(1);
    const mouth = out[1];
    expect(mouth.width).toBeCloseTo(5279.291, 2);
    expect(mouth.length).toBeCloseTo(1524, 3);
    expect(mouth.area).toBeCloseTo((5279.291 * 1524) / 2, -1);
    const corners = out[2];
    expect(corners.count).toBe(2);
    expect(corners.area).toBeCloseTo(2195262.58, -1);
    expect(corners.area * 2).toBeCloseTo(4390525.17, -1);
    expect(corners.width).toBeCloseTo(3048, 3);
    expect(corners.length).toBeCloseTo(4572, 3);
  });
  it('lists the 180 degree pieces', () => {
    const cone = coneFromSector(ft(10), 180, none)!;
    const l = layoutSector(sheet1620, ft(10), 180, maxCutRadius(sheet1620.long, sheet1620.short, 180));
    const out = leftovers(l, cone);
    expect(out.map((o) => o.id)).toEqual(['far-strip', 'corners']);
    expect(out[0].width).toBeCloseTo(6096, 3);
    expect(out[0].length).toBeCloseTo(1828.8, 3);
    expect(out[1].area).toBeCloseTo(1993716, -2);
    expect(out[1].area).toBeCloseTo(ft(10) * ft(10) * (1 - Math.PI / 4), 3);
  });
  it('lists side strips for a wide sheet', () => {
    const wide = joinSheets(ft(10), ft(20), 1, 'long', 0);
    const cone = coneFromSector(ft(5), 180, none)!;
    const l = layoutSector(wide, ft(5), 180, { rotated: false, limitedBy: 'along' });
    const side = leftovers(l, cone).find((o) => o.id === 'side-strips')!;
    expect(side.count).toBe(2);
    expect(side.width).toBeCloseTo((ft(20) - ft(10)) / 2, 6);
    expect(side.length).toBeCloseTo(ft(5), 6);
  });
});
