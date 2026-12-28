import { sectorBox } from '../cone.js';
import { describe, expect, it } from 'vitest';
import { maxCutRadius } from '../cone.js';
import { STANDARD_TARPS, planReverse } from '../plans.js';
import { MM_PER_FT } from '../types.js';

const none = { hem: 0, overlap: 0, apexCut: 0 };
const plan = planReverse(3048, 216, none, 12.7, 1524);

describe('STANDARD_TARPS', () => {
  it('has 27 sorted unique entries', () => {
    expect(STANDARD_TARPS).toHaveLength(27);
    expect(new Set(STANDARD_TARPS.map((t) => t.id)).size).toBe(27);
    for (const t of STANDARD_TARPS) expect(t.width).toBeLessThanOrEqual(t.length);
    expect(STANDARD_TARPS.filter((t) => t.system === 'us')).toHaveLength(18);
    expect(STANDARD_TARPS.filter((t) => t.system === 'metric')).toHaveLength(9);
  });
  it('has ids, labels and mm sizes', () => {
    const t = STANDARD_TARPS.find((x) => x.id === 'us-16x20')!;
    expect(t.label).toBe('16 × 20 ft');
    expect(t.width).toBeCloseTo(16 * MM_PER_FT, 6);
    expect(t.length).toBeCloseTo(20 * MM_PER_FT, 6);
    const m = STANDARD_TARPS.find((x) => x.id === 'm-4x6')!;
    expect(m.label).toBe('4 × 6 m');
    expect(m.length).toBe(6000);
  });
});

describe('planReverse D 12 ft / h 8 ft', () => {
  it('has the minimum tarp', () => {
    expect(plan.minTarp.short).toBeCloseTo(3989.884, 1);
    expect(plan.minTarp.long).toBeCloseTo(6096, 3);
  });
  it('lists single tarps in order', () => {
    expect(plan.singleTarps.map((o) => o.tarp.id)).toEqual(['us-15x20', 'us-16x20', 'us-16x24']);
    for (const o of plan.singleTarps) {
      expect(o.count).toBe(1);
      expect(o.joinEdge).toBeNull();
      expect(o.spareRadius).toBeGreaterThanOrEqual(-1e-6);
      expect(o.maxCutRadius - 3048).toBeCloseTo(o.spareRadius, 6);
    }
  });
  it('excludes the 5 x 6 m and 4 x 6 m tarps', () => {
    const ids = plan.singleTarps.map((o) => o.tarp.id);
    expect(ids).not.toContain('m-5x6');
    expect(ids).not.toContain('m-4x6');
    expect(maxCutRadius(6000, 4000, 216).radius).toBeLessThan(3048);
  });
  it('has a near miss that is smaller', () => {
    expect(plan.nearMiss).not.toBeNull();
    const t = plan.nearMiss!.tarp;
    expect(maxCutRadius(t.length, t.width, 216).radius).toBeLessThan(3048);
    expect(plan.nearMiss!.cone.diameter).toBeLessThan(3657.6);
  });
  it('has the gore plan', () => {
    const g = plan.gores!;
    expect(g.count).toBe(8);
    expect(g.apexAngle).toBe(27);
    expect(g.hemChord).toBeCloseTo(1423.083, 2);
    expect(g.cutWidth).toBeCloseTo(1448.483, 2);
    expect(g.perRow).toBe(1);
    expect(g.totalLength).toBeCloseTo(24384, 6);
    expect(g.cutLength).toBe(3048);
  });
  it('has the strip plan', () => {
    const s = plan.strips!;
    const along = planReverse(3048, 216, none, 12.7, 1524).strips!;
    expect(along).toEqual(s);
    expect(['along', 'across']).toContain(s.direction);
    expect(s.count).toBe(s.lengths.length);
    expect(s.count).toBe(s.direction === 'along' ? 3 : 5);
    for (const len of s.lengths) {
      expect(len).toBeGreaterThan(0);
      expect(len).toBeLessThanOrEqual(6096 + 25.4 + 25.4 + 1e-6);
      expect(Math.abs(len / 25.4 - Math.round(len / 25.4))).toBeLessThan(1e-9);
    }
    expect(s.totalLength).toBeCloseTo(s.lengths.reduce((a, b) => a + b, 0), 9);
    // both directions are tried: the chosen one is not worse than 5 full-length strips
    expect(s.totalLength).toBeLessThan(5 * (6096 + 50.8));
  });
});

describe('planReverse extras', () => {
  it('lists joined plans smallest first and never repeats a single fit', () => {
    const big = planReverse(6000, 240, none, 12.7, 1524);
    expect(big.joinedTarps.length).toBeGreaterThan(0);
    expect(big.joinedTarps.length).toBeLessThanOrEqual(3);
    const singles = new Set(
      STANDARD_TARPS.filter((t) => maxCutRadius(t.length, t.width, 240).radius >= 6000 - 1e-6).map((t) => t.id),
    );
    for (const o of big.joinedTarps) {
      expect([2, 3]).toContain(o.count);
      expect(['long', 'short']).toContain(o.joinEdge);
      expect(singles.has(o.tarp.id)).toBe(false);
      expect(o.spareRadius).toBeGreaterThanOrEqual(-1e-6);
      expect(o.area).toBeCloseTo(o.count * o.tarp.width * o.tarp.length, 3);
    }
    const areas = big.joinedTarps.map((o) => o.area);
    expect([...areas].sort((a, b) => a - b)).toEqual(areas);
  });
  it('has no strips when the fabric is too narrow', () => {
    expect(planReverse(3048, 216, none, 12.7, 25.4).strips).toBeNull();
    expect(planReverse(3048, 216, none, 12.7, 10).strips).toBeNull();
  });
  it('has no near miss when every tarp fits', () => {
    expect(planReverse(100, 180, none, 12.7, 1524).nearMiss).toBeNull();
  });
  it('has no gores when the fabric is far too narrow', () => {
    expect(planReverse(3048, 216, none, 12.7, 20).gores).toBeNull();
  });
  it('counts gores wider than a half circle by their diameter', () => {
    const g = planReverse(1000, 330, none, 0, 2000).gores!;
    expect(g.count).toBe(1);
    expect(g.hemChord).toBeCloseTo(2000, 6);
  });
});

describe('strip lengths cover the sector', () => {
  const rad = (d: number) => (d * Math.PI) / 180;
  /** Dense boundary of the sector in box coordinates, sampled independently of the plan's own outline. */
  function dense(R: number, theta: number, width: number): Array<[number, number]> {
    const apexX = width / 2;
    const apexY = theta <= 180 ? 0 : R * Math.abs(Math.cos(rad(theta / 2)));
    const pts: Array<[number, number]> = [];
    const a0 = 90 - theta / 2;
    const a1 = 90 + theta / 2;
    for (const dir of [a0, a1]) for (let i = 0; i <= 20000; i++) pts.push([apexX + ((R * i) / 20000) * Math.cos(rad(dir)), apexY + ((R * i) / 20000) * Math.sin(rad(dir))]);
    for (let i = 0; i <= 20000; i++) { const a = a0 + ((a1 - a0) * i) / 20000; pts.push([apexX + R * Math.cos(rad(a)), apexY + R * Math.sin(rad(a))]); }
    return pts;
  }
  it('no strip is shorter than the sector it has to cover (zero seam allowance, so nothing hides it)', () => {
    let checked = 0;
    for (const [R, theta, fabric] of [[3048, 216, 1500], [3048, 150, 1400], [3500, 120, 1300], [2600, 200, 1100], [4200, 160, 1524], [3000, 100, 1250], [3300, 240, 1450]] as const) {
      const s = planReverse(R, theta, none, 0, fabric).strips;
      if (!s) continue;
      const box = sectorBox(R, theta);
      const pts = dense(R, theta, box.width);
      const bandIdx = s.direction === 'along' ? 1 : 0;
      for (let k = 0; k < s.lengths.length; k++) {
        const lo = k * fabric;
        const hi = lo + fabric;
        const inBand = pts.filter((p) => p[bandIdx] >= lo && p[bandIdx] <= hi).map((p) => p[1 - bandIdx]);
        if (!inBand.length) continue;
        const exact = Math.max(...inBand) - Math.min(...inBand);
        expect(s.lengths[k], `R${R} theta${theta} fabric${fabric} strip ${k} ${s.direction}`).toBeGreaterThanOrEqual(exact - 0.05);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(10);
  });
});
