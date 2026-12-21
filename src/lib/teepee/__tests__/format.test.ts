import { describe, expect, it } from 'vitest';
import { formatAngle, formatArea, formatLength, fromDisplay, toDisplay, unitLabel } from '../format.js';

describe('formatLength', () => {
  it('formats feet and inches', () => {
    expect(formatLength(2639.652, 'ft')).toBe('8.66 ft (8′ 8″)');
    expect(formatLength(3048, 'ft')).toBe('10 ft');
    expect(formatLength(3640, 'ft')).toBe('11.94 ft (11′ 11″)');
    expect(formatLength(3655, 'ft')).toBe('11.99 ft (12′ 0″)');
    expect(formatLength(3048, 'ft', 'big')).toBe('10 ft');
  });
  it('formats small lengths', () => {
    expect(formatLength(152.4, 'ft', 'small')).toBe('6 in');
    expect(formatLength(38.1, 'ft', 'small')).toBe('1.5 in');
    expect(formatLength(152, 'm', 'small')).toBe('15.2 cm');
    expect(formatLength(150, 'm', 'small')).toBe('15 cm');
  });
  it('formats metres', () => {
    expect(formatLength(2639.652, 'm')).toBe('2.64 m');
    expect(formatLength(3000, 'm', 'big')).toBe('3 m');
  });
  it('survives non-finite values', () => {
    expect(formatLength(NaN, 'ft')).toBe('n/a');
    expect(formatLength(Infinity, 'm')).toBe('n/a');
  });
});

describe('formatArea / formatAngle', () => {
  it('formats area', () => {
    expect(formatArea(139.6 * 304.8 * 304.8, 'ft')).toBe('139.6 sq ft');
    expect(formatArea(12.97e6, 'm')).toBe('12.97 m²');
  });
  it('formats angle', () => {
    expect(formatAngle(48.19)).toBe('48.2°');
    expect(formatAngle(240)).toBe('240.0°');
  });
});

describe('toDisplay / fromDisplay / unitLabel', () => {
  it('converts and rounds to 4 decimals', () => {
    expect(toDisplay(304.8, 'ft', 'big')).toBe(1);
    expect(toDisplay(25.4, 'ft', 'small')).toBe(1);
    expect(toDisplay(1000, 'm', 'big')).toBe(1);
    expect(toDisplay(10, 'm', 'small')).toBe(1);
    expect(toDisplay(2639.652, 'ft', 'big')).toBe(8.6603);
  });
  it('converts back', () => {
    expect(fromDisplay(1, 'ft', 'big')).toBe(304.8);
    expect(fromDisplay(1, 'ft', 'small')).toBe(25.4);
    expect(fromDisplay(2, 'm', 'big')).toBe(2000);
    expect(fromDisplay(3, 'm', 'small')).toBe(30);
  });
  it('labels units', () => {
    expect(unitLabel('ft', 'big')).toBe('ft');
    expect(unitLabel('ft', 'small')).toBe('in');
    expect(unitLabel('m', 'big')).toBe('m');
    expect(unitLabel('m', 'small')).toBe('cm');
  });
});

describe('formatLength edge cases', () => {
  it('drops the feet-and-inches echo on whole feet and uses inches under a foot', async () => {
    const { formatLength } = await import('../format.js');
    expect(formatLength(6096, 'ft')).toBe('20 ft');
    expect(formatLength(149.1, 'ft')).toBe('5.87 in');
    expect(formatLength(3657.6 + 25.4, 'ft')).toBe('12.08 ft (12′ 1″)');
  });
});
