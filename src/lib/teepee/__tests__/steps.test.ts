import { describe, expect, it } from 'vitest';
import { computeTeepee, DEFAULT_TEEPEE_INPUTS } from '../model.js';
import { markingSteps } from '../steps.js';
import type { TeepeeInputs, TeepeeModel } from '../types.js';

function build(overrides: Partial<TeepeeInputs> = {}): TeepeeModel {
  const r = computeTeepee({ ...DEFAULT_TEEPEE_INPUTS, ...overrides });
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  return r;
}

describe('markingSteps', () => {
  it('gives the default model a full set of steps', () => {
    const steps = markingSteps(build());
    expect(steps.length).toBeGreaterThanOrEqual(8);
    expect(steps.some((s) => s.includes('10 ft'))).toBe(true);
    expect(steps.some((s) => /door/i.test(s))).toBe(true);
    expect(steps.some((s) => /stove jack/i.test(s))).toBe(true);
  });

  it('says the straight edges are the tarp edge at 180 degrees', () => {
    const steps = markingSteps(build({ sector_angle: 180 }));
    expect(steps.some((s) => s.includes('tarp edge'))).toBe(true);
  });

  it('gives corner distances above 180 and a line angle below', () => {
    expect(markingSteps(build()).some((s) => s.includes('from the left-hand corner and'))).toBe(true);
    expect(markingSteps(build({ sector_angle: 150 })).some((s) => s.includes('15.0° to the base edge'))).toBe(true);
  });

  it('never contains NaN or undefined', () => {
    for (const angle of [120, 180, 181, 240, 330]) {
      for (const steps of [
        markingSteps(build({ sector_angle: angle, hem: 50.8, overlap: 152.4, apex_cut: 101.6 })),
        markingSteps(build({ sector_angle: angle, units: 'm' })),
      ]) {
        for (const s of steps) expect(s).not.toMatch(/NaN|undefined|Infinity/);
      }
    }
  });

  it('adds hem, overlap and apex-cut steps only when set', () => {
    const plain = markingSteps(build({ overlap: 0 })).join('\n');
    expect(markingSteps(build()).join('\n')).toContain('overlap line');
    expect(plain).not.toContain('hem fold');
    expect(plain).not.toContain('overlap line');
    const full = markingSteps(build({ hem: 50.8, overlap: 152.4, apex_cut: 101.6 })).join('\n');
    expect(full).toContain('hem fold');
    expect(full).toContain('overlap line');
    expect(full).toContain('left-hand edge laps over the right-hand edge');
    expect(full).toContain('second, small arc');
  });

  it('starts with the sewing step for joined tarps and states the seam allowance', () => {
    const steps = markingSteps(build({ tarp_count: 2 }));
    expect(steps[0]).toMatch(/^Sew the 2 tarps/);
    expect(steps[0]).toContain('0.5 in seam allowance');
  });

  it('starts a reverse model with the minimum sheet', () => {
    const steps = markingSteps(build({ mode: 'reverse' }));
    expect(steps[0].startsWith('Start from a sheet at least')).toBe(true);
  });

  it('says the pipe leaves through the apex when it does', () => {
    const steps = markingSteps(build({ stove_offset: 0, pipe_diameter: 200 }));
    expect(steps.some((s) => s.includes('leaves through the apex'))).toBe(true);
  });
});
