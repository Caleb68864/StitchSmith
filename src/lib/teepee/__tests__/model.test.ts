import { describe, expect, it } from 'vitest';
import {
  DEFAULT_TEEPEE_INPUTS as D,
  computeTeepee,
  forwardInputsFor,
  validateTeepeeInputs,
} from '../model.js';
import { MM_PER_FT, type TeepeeInputs, type TeepeeModel } from '../types.js';

const ok = (i: TeepeeInputs): TeepeeModel => {
  const r = computeTeepee(i);
  if (!r.ok) throw new Error(r.errors.map((e) => e.message).join('; '));
  return r;
};
const ids = (m: TeepeeModel): string[] => m.warnings.map((w) => w.id);
const reverse: TeepeeInputs = { ...D, mode: 'reverse', target_diameter: 12 * MM_PER_FT, target_height: 8 * MM_PER_FT };

describe('defaults', () => {
  it('are a 16 × 20 ft tarp at 240° with a 6 in overlap', () => {
    expect(D.overlap).toBe(152.4);
    const m = ok(D);
    // effective angle 240° − 152.4/3048 rad = 237.135°
    expect(m.cone.effectiveAngle).toBeCloseTo(237.1352, 3);
    expect(m.cone.diameter).toBeCloseTo(4015.490, 2);
    expect(m.cone.height).toBeCloseTo(2293.309, 2);
    expect(m.cone.wallAngle).toBeCloseTo(48.7985, 3);
  });
  it('compute to the textbook tent without overlap', () => {
    const m = ok({ ...D, overlap: 0 });
    expect(m.cone.diameter).toBeCloseTo(4064, 3);
    expect(m.cone.height).toBeCloseTo(2271.845, 2);
    expect(m.reverse).toBeNull();
    expect(m.poleLength).toBe(m.cone.topHeight);
    expect(m.jack).not.toBeNull();
    expect(m.leftovers.length).toBeGreaterThan(0);
    expect(validateTeepeeInputs(D)).toEqual([]);
  });
  it('16 x 20 at 180 gives D 3048, h 2639.652', () => {
    const m = ok({ ...D, sector_angle: 180, overlap: 0 });
    expect(m.cone.diameter).toBeCloseTo(3048, 3);
    // spec quotes 2639.652; the exact value is 3048 * sqrt(3) / 2 = 2639.645
    expect(Math.abs(m.cone.height - 2639.652) / 2639.652).toBeLessThan(1e-5);
  });
  it('joins tarps and records seams', () => {
    const m = ok({ ...D, tarp_count: 2, join_edge: 'long' });
    expect(m.layout.seams).toHaveLength(1);
    expect(m.cone.cutRadius).toBeGreaterThan(ok(D).cone.cutRadius);
  });
});

describe('reverse', () => {
  it('computes the 12 x 8 ft plan', () => {
    const m = ok(reverse);
    expect(m.cone.cutRadius).toBeCloseTo(3048, 3);
    // 216° to close the cone plus 152.4/3048 rad of overlap
    expect(m.cone.cutAngle).toBeCloseTo(218.8648, 3);
    expect(m.cone.effectiveAngle).toBeCloseTo(216, 3);
    expect(ok({ ...reverse, overlap: 0 }).cone.cutAngle).toBeCloseTo(216, 3);
    expect(m.reverse!.singleTarps[0].tarp.id).toBe('us-15x20');
    expect(m.layout.sheetAlong * m.layout.sheetAcross).toBeCloseTo(
      m.layout.box.width * m.layout.box.depth, 0);
    expect(ids(m)).not.toContain('short-side-limits');
  });
  it('works by angle', () => {
    const m = ok({ ...reverse, reverse_by: 'angle', target_angle: 240 });
    expect(m.cone.cutAngle).toBe(240);
    expect(m.cone.diameter).toBeCloseTo(12 * MM_PER_FT, 3);
  });
  it('errors when the height needs an angle outside the range', () => {
    const low = computeTeepee({ ...reverse, target_height: 300 });
    expect(low.ok).toBe(false);
    if (!low.ok) {
      expect(low.errors[0].field).toBe('target_height');
      expect(low.errors[0].message).toContain('Raise');
    }
    const tall = computeTeepee({ ...reverse, target_height: 20 * MM_PER_FT });
    expect(tall.ok).toBe(false);
    if (!tall.ok) expect(tall.errors[0].message).toContain('Lower');
  });
  it('forwardInputsFor makes a tent at least as big as asked', () => {
    const m = ok(reverse);
    for (const opt of [...m.reverse!.singleTarps, ...m.reverse!.joinedTarps]) {
      const fwd = forwardInputsFor(reverse, opt, m.cone.cutAngle);
      expect(fwd.mode).toBe('forward');
      expect(fwd.tarp_count).toBe(opt.count);
      expect(fwd.tarp_width).toBe(opt.tarp.width);
      expect(fwd.tarp_length).toBe(opt.tarp.length);
      expect(fwd.target_diameter).toBe(reverse.target_diameter);
      const back = ok(fwd);
      expect(back.cone.diameter).toBeGreaterThanOrEqual(reverse.target_diameter - 1e-6);
    }
  });
  it('forwardInputsFor builds the planned tent, not the biggest the tarp allows', () => {
    const m = ok(reverse);
    const roomy = [...m.reverse!.singleTarps, ...m.reverse!.joinedTarps].find((o) => o.spareRadius > 100)!;
    expect(roomy, 'a plan with a tarp bigger than needed').toBeTruthy();
    const back = ok(forwardInputsFor(reverse, roomy, m.cone.cutAngle, m.cone.cutRadius));
    expect(back.cone.cutRadius).toBeCloseTo(m.cone.cutRadius, 3);
    expect(back.cone.diameter).toBeCloseTo(m.cone.diameter, 2);
    expect(back.cone.height).toBeCloseTo(m.cone.height, 2);
  });
  it('forwardInputsFor rounds the angle and keeps join_edge for singles', () => {
    const opt = ok(reverse).reverse!.singleTarps[0];
    const f = forwardInputsFor({ ...reverse, join_edge: 'short' }, opt, 185.218349);
    expect(f.sector_angle).toBe(185.2183);
    expect(f.join_edge).toBe('short');
    const joined = { ...opt, count: 2, joinEdge: 'long' as const };
    expect(forwardInputsFor(reverse, joined, 216).join_edge).toBe('long');
  });
});

describe('cut_radius cap', () => {
  it('does not blame the sheet depth when the planned radius, not the sheet, sets the size', () => {
    const free = computeTeepee({ ...D, sector_angle: 330 });
    expect(free.ok && free.warnings.map((w) => w.id)).toContain('short-side-limits');
    const capped = computeTeepee({ ...D, sector_angle: 330, cut_radius: 1500 });
    expect(capped.ok && capped.warnings.map((w) => w.id)).not.toContain('short-side-limits');
    expect(capped.ok && capped.cone.cutRadius).toBeCloseTo(1500, 6);
  });
  it('a cap bigger than the tarp takes changes nothing', () => {
    const a = ok({ ...D, cut_radius: 1e6 });
    const b = ok(D);
    expect(a.cone.cutRadius).toBeCloseTo(b.cone.cutRadius, 9);
  });
});

describe('joined tarps with a huge seam allowance', () => {
  it('blames the seam allowance, not the overlap', () => {
    const r = computeTeepee({ ...D, tarp_count: 2, tarp_width: 1000, tarp_length: 1000, seam_allowance: 1000 });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.errors[0].field).toBe('seam_allowance');
    expect(r.errors[0].message).toMatch(/seam allowance/i);
  });
});

describe('validation', () => {
  const bad = (patch: Partial<TeepeeInputs>, field: keyof TeepeeInputs): void => {
    const errs = validateTeepeeInputs({ ...D, ...patch });
    expect(errs.some((e) => e.field === field && e.severity === 'error')).toBe(true);
    const r = computeTeepee({ ...D, ...patch });
    expect(r.ok).toBe(false);
  };
  const numeric = (Object.keys(D) as Array<keyof TeepeeInputs>).filter((k) => typeof D[k] === 'number');
  it.each(numeric)('rejects non-finite %s', (field) => {
    bad({ [field]: NaN } as Partial<TeepeeInputs>, field);
    bad({ [field]: Infinity } as Partial<TeepeeInputs>, field);
  });
  it.each(['seam_allowance', 'hem', 'overlap', 'apex_cut', 'stove_offset', 'person_offset', 'cot_offset'] as const)(
    'rejects negative %s', (f) => bad({ [f]: -1 }, f));
  it.each([
    'tarp_width', 'tarp_length', 'target_diameter', 'target_height', 'fabric_width', 'door_height', 'door_width',
    'stove_length', 'stove_width', 'stove_height', 'person_height', 'cot_length', 'cot_width', 'cot_height',
  ] as const)('rejects zero %s', (f) => bad({ [f]: 0 }, f));
  it('rejects a bad tarp_count', () => {
    for (const n of [0, 4, 1.5, -1]) bad({ tarp_count: n }, 'tarp_count');
  });
  it('rejects angles out of range', () => {
    bad({ sector_angle: 119 }, 'sector_angle');
    bad({ sector_angle: 331 }, 'sector_angle');
    bad({ target_angle: 100 }, 'target_angle');
    bad({ target_angle: 340 }, 'target_angle');
    expect(validateTeepeeInputs({ ...D, sector_angle: 120, target_angle: 330 })).toEqual([]);
  });
  it('rejects bad enums', () => {
    bad({ mode: 'sideways' as never }, 'mode');
    bad({ units: 'yd' as never }, 'units');
    bad({ join_edge: 'top' as never }, 'join_edge');
    bad({ reverse_by: 'size' as never }, 'reverse_by');
  });
  it('allows a zero pipe diameter and returns no jack', () => {
    const m = ok({ ...D, pipe_diameter: 0 });
    expect(m.jack).toBeNull();
  });
  it('reports a null cone on overlap', () => {
    const r = computeTeepee({ ...D, hem: 1e6 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[0].field).toBe('overlap');
    const r2 = computeTeepee({ ...D, overlap: 1e6 });
    expect(r2.ok).toBe(false);
  });
  it('never throws on awkward numbers', () => {
    const odd = [0, -0, 1e-300, 1e300, -5, 119.9999, 330.0001, 1e15];
    for (const f of Object.keys(D) as Array<keyof TeepeeInputs>) {
      if (typeof D[f] !== 'number') continue;
      for (const v of [...odd, NaN, Infinity, -Infinity]) {
        for (const mode of ['forward', 'reverse'] as const) {
          expect(() => computeTeepee({ ...D, mode, [f]: v })).not.toThrow();
        }
      }
    }
  });
});

describe('warnings', () => {
  it('always includes poly-melts and no-overlap at zero overlap', () => {
    const m = ok({ ...D, overlap: 0 });
    expect(ids(m)).toContain('poly-melts');
    expect(ids(m)).toContain('no-overlap');
    expect(ids(ok(D))).toContain('poly-melts');
    expect(ids(ok(D))).not.toContain('no-overlap');
  });
  it('shallow-wall', () => {
    const shallow = ok({ ...D, sector_angle: 330 });
    expect(shallow.cone.wallAngle).toBeLessThan(35);
    expect(ids(shallow)).toContain('shallow-wall');
    expect(shallow.warnings.find((w) => w.id === 'shallow-wall')!.severity).toBe('warning');
    expect(ids(ok(D))).not.toContain('shallow-wall');
  });
  it('long-pole', () => {
    const tall = ok({ ...D, tarp_width: 8 * 3048, tarp_length: 8 * 3048 * 1.2, sector_angle: 180 });
    expect(tall.poleLength).toBeGreaterThan(3048);
    expect(ids(tall)).toContain('long-pole');
    expect(ids(ok(D))).not.toContain('long-pole');
  });
  it('sitting-height', () => {
    expect(ids(ok({ ...D, person_height: 3000 }))).toContain('sitting-height');
    expect(ids(ok(D))).not.toContain('sitting-height');
  });
  it('short-side-limits only forward and when across limits', () => {
    expect(ids(ok({ ...D, sector_angle: 270 }))).toContain('short-side-limits');
    expect(ids(ok({ ...D, sector_angle: 180 }))).not.toContain('short-side-limits');
    expect(ids(ok({ ...reverse, target_height: 6 * MM_PER_FT }))).not.toContain('short-side-limits');
  });
  it('crawl-door', () => {
    expect(ids(ok({ ...D, door_height: 2100 }))).toContain('crawl-door');
    expect(ids(ok(D))).not.toContain('crawl-door');
  });
  it('stove-clearance, person-fit, cot-fit', () => {
    const base = ids(ok(D));
    for (const id of ['stove-clearance', 'person-fit', 'cot-fit']) expect(base).not.toContain(id);
    const m = ok({ ...D, stove_offset: 1700, person_offset: 1900, cot_offset: 3000 });
    for (const [id, field] of [
      ['stove-clearance', 'stove_offset'], ['person-fit', 'person_offset'], ['cot-fit', 'cot_offset'],
    ] as const) {
      const w = m.warnings.find((x) => x.id === id)!;
      expect(w).toBeDefined();
      expect(w.field).toBe(field);
      expect(w.severity).toBe('warning');
    }
    expect(ids(ok({ ...D, stove_clearance: 5000 }))).toContain('stove-clearance');
  });
  it('pipe-apex', () => {
    const m = ok({ ...D, stove_offset: 0, stove_length: 100 });
    expect(m.jack!.throughApex).toBe(true);
    expect(ids(m)).toContain('pipe-apex');
    expect(ids(ok(D))).not.toContain('pipe-apex');
  });
  it('formats lengths in the chosen units', () => {
    const ft = ok({ ...D, person_height: 3000 }).warnings.find((w) => w.id === 'sitting-height')!;
    expect(ft.message).toContain('ft');
    const m = ok({ ...D, units: 'm', person_height: 3000 }).warnings.find((w) => w.id === 'sitting-height')!;
    expect(m.message).toContain(' m');
    expect(m.message).not.toContain('ft');
  });
});
