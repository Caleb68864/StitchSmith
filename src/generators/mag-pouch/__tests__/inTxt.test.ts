// @vitest-environment node
/**
 * inTxt once stripped "0+$" from a plain number string, so whole numbers ending
 * in zero lost digits (10 printed as 1") and zero printed as a bare inch mark.
 */
import { describe, it, expect } from 'vitest';
import { inTxt } from '../steps.js';
import { buildPattern } from '../buildPattern.js';
import type { MagPouchInputs } from '../types.js';

describe('inTxt', () => {
  it('keeps whole numbers that end in zero', () => {
    expect(inTxt(10)).toBe('10"');
    expect(inTxt(20)).toBe('20"');
    expect(inTxt(100)).toBe('100"');
  });

  it('prints zero as 0', () => {
    expect(inTxt(0)).toBe('0"');
  });

  it('rounds to two decimals and drops trailing decimal zeros', () => {
    expect(inTxt(4.5)).toBe('4.5"');
    expect(inTxt(3)).toBe('3"');
    expect(inTxt(10.5)).toBe('10.5"');
    expect(inTxt(3.7375)).toBe('3.74"');
    expect(inTxt(2.0125)).toBe('2.01"');
    expect(inTxt(1.5)).toBe('1.5"');
    expect(inTxt(10.004)).toBe('10"');
  });
});

describe('Mag Pouch text with a number ending in zero', () => {
  // A 10" custom magazine at 65% coverage: pouch 6.5", 3.5" stands proud.
  const tall: MagPouchInputs = {
    magazine: { mode: 'custom', width: 2.5, thickness: 0.9, height: 10, units: 'in' },
    exposed_percentage: 0.65,
    retention: 'flap_velcro',
    attachment: 'pals',
    drainage: 'open_corner',
    seamAllowance: 0.375,
  };

  it('the assembly step names the 10" magazine', () => {
    const text = buildPattern(tall).steps.map((s) => s.body).join('\n');
    expect(text).toContain('The pouch is 6.5" deep on a 10" magazine, so 3.5" stands proud');
    expect(text).not.toContain('on a 1" magazine');
  });

  it('a loop no longer than the hook reads 0", not a bare inch mark', () => {
    const text = buildPattern({ ...tall, hook_length: 3, loop_length: 3 }).steps.map((s) => s.body).join('\n');
    expect(text).toContain('the loop is longer than the hook by 0" so');
  });
});
