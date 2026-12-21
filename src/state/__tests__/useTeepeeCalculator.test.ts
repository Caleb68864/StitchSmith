import { beforeEach, describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { DEFAULT_TEEPEE_INPUTS } from '../../lib/teepee/index.js';
import { TEEPEE_STORAGE_KEY, useTeepeeCalculator } from '../useTeepeeCalculator.js';

beforeEach(() => localStorage.clear());

describe('useTeepeeCalculator', () => {
  it('starts from the defaults', () => {
    const { result } = renderHook(() => useTeepeeCalculator());
    expect(result.current.inputs).toEqual(DEFAULT_TEEPEE_INPUTS);
  });

  it('persists updates and reloads them', () => {
    const first = renderHook(() => useTeepeeCalculator());
    act(() => first.result.current.update({ sector_angle: 200, units: 'm' }));
    const saved = JSON.parse(localStorage.getItem(TEEPEE_STORAGE_KEY)!);
    expect(saved.version).toBe(1);
    expect(saved.inputs.sector_angle).toBe(200);
    first.unmount();
    const second = renderHook(() => useTeepeeCalculator());
    expect(second.result.current.inputs.sector_angle).toBe(200);
    expect(second.result.current.inputs.units).toBe('m');
  });

  it('falls back per key on a wrong type or unknown enum value', () => {
    localStorage.setItem(
      TEEPEE_STORAGE_KEY,
      JSON.stringify({ version: 1, inputs: { sector_angle: 'wide', mode: 'sideways', units: 'm', hem: 25 } }),
    );
    const { result } = renderHook(() => useTeepeeCalculator());
    expect(result.current.inputs.sector_angle).toBe(DEFAULT_TEEPEE_INPUTS.sector_angle);
    expect(result.current.inputs.mode).toBe('forward');
    expect(result.current.inputs.units).toBe('m');
    expect(result.current.inputs.hem).toBe(25);
  });

  it('falls back to defaults on corrupt JSON', () => {
    localStorage.setItem(TEEPEE_STORAGE_KEY, '{not json');
    const { result } = renderHook(() => useTeepeeCalculator());
    expect(result.current.inputs).toEqual(DEFAULT_TEEPEE_INPUTS);
  });

  it('reset restores the defaults', () => {
    const { result } = renderHook(() => useTeepeeCalculator());
    act(() => result.current.update({ sector_angle: 200 }));
    act(() => result.current.reset());
    expect(result.current.inputs).toEqual(DEFAULT_TEEPEE_INPUTS);
  });
});
