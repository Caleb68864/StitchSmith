import { beforeEach, describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { MM_PER_FT } from '../../lib/teepee/index.js';
import { SAVED_TARPS_STORAGE_KEY, useSavedTarps } from '../useSavedTarps.js';

beforeEach(() => localStorage.clear());

const ft = (n: number) => n * MM_PER_FT;

describe('useSavedTarps', () => {
  it('starts empty', () => {
    const { result } = renderHook(() => useSavedTarps());
    expect(result.current.tarps).toEqual([]);
  });

  it('add sorts the sides (width is the short one) and trims the label', () => {
    const { result } = renderHook(() => useSavedTarps());
    act(() => { result.current.add('  brown  ', ft(20), ft(16)); });
    expect(result.current.tarps).toHaveLength(1);
    const t = result.current.tarps[0];
    expect(t.label).toBe('brown');
    expect(t.width).toBeCloseTo(ft(16));
    expect(t.length).toBeCloseTo(ft(20));
    expect(t.id).toBeTruthy();
  });

  it('an empty label becomes the size, in the display units', () => {
    const { result } = renderHook(() => useSavedTarps());
    act(() => { result.current.add('  ', ft(20), ft(16)); });
    act(() => { result.current.add('', 4000, 5000, 'm'); });
    act(() => { result.current.add('', ft(10.5), ft(12), 'ft'); });
    expect(result.current.tarps.map((t) => t.label)).toEqual(['16 × 20 ft', '4 × 5 m', '10.5 × 12 ft']);
  });

  it('gives each tarp a unique id, even for identical sizes', () => {
    const { result } = renderHook(() => useSavedTarps());
    act(() => { result.current.add('a', ft(10), ft(12)); result.current.add('a', ft(10), ft(12)); });
    const ids = result.current.tarps.map((t) => t.id);
    expect(new Set(ids).size).toBe(2);
  });

  it('removes by id', () => {
    const { result } = renderHook(() => useSavedTarps());
    act(() => { result.current.add('a', ft(10), ft(12)); result.current.add('b', ft(8), ft(9)); });
    const first = result.current.tarps[0].id;
    act(() => result.current.remove(first));
    expect(result.current.tarps.map((t) => t.label)).toEqual(['b']);
  });

  it('persists across a remount', () => {
    const first = renderHook(() => useSavedTarps());
    act(() => { first.result.current.add('brown', ft(16), ft(20)); });
    expect(JSON.parse(localStorage.getItem(SAVED_TARPS_STORAGE_KEY)!).version).toBe(1);
    first.unmount();
    const second = renderHook(() => useSavedTarps());
    expect(second.result.current.tarps.map((t) => t.label)).toEqual(['brown']);
  });

  it('reads junk storage as an empty list', () => {
    for (const junk of ['{not json', 'null', '{"tarps":"x"}', '{"version":1}', '[1,2]']) {
      localStorage.setItem(SAVED_TARPS_STORAGE_KEY, junk);
      const { result } = renderHook(() => useSavedTarps());
      expect(result.current.tarps).toEqual([]);
    }
  });

  it('drops invalid entries but keeps good ones', () => {
    localStorage.setItem(
      SAVED_TARPS_STORAGE_KEY,
      JSON.stringify({ version: 1, tarps: [
        { id: 'ok', label: 'good', width: 100, length: 200 },
        { id: 'bad', label: 'neg', width: -1, length: 200 },
        { label: 'noid', width: 1, length: 2 },
        null,
        { id: 'ok', label: 'dup', width: 1, length: 2 },
      ] }),
    );
    const { result } = renderHook(() => useSavedTarps());
    expect(result.current.tarps.map((t) => t.id)).toEqual(['ok']);
  });

  it('ignores sizes that are not positive finite numbers', () => {
    const { result } = renderHook(() => useSavedTarps());
    act(() => { result.current.add('x', 0, ft(10)); });
    act(() => { result.current.add('x', -3, ft(10)); });
    act(() => { result.current.add('x', NaN, ft(10)); });
    act(() => { result.current.add('x', ft(10), Infinity); });
    expect(result.current.tarps).toEqual([]);
  });
});
