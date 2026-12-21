import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_TEEPEE_INPUTS, validateTeepeeInputs, type TeepeeInputs } from '../lib/teepee/index.js';

export const TEEPEE_STORAGE_KEY = 'stitchsmith.teepee.calculator';

/** Saved values win key by key, but only when their type matches the default's and enums are valid. */
function mergeSaved(saved: unknown): TeepeeInputs {
  const merged: TeepeeInputs = { ...DEFAULT_TEEPEE_INPUTS };
  if (!saved || typeof saved !== 'object') return merged;
  const source = saved as Record<string, unknown>;
  const target = merged as unknown as Record<string, unknown>;
  for (const key of Object.keys(DEFAULT_TEEPEE_INPUTS) as Array<keyof TeepeeInputs>) {
    if (typeof source[key] === typeof DEFAULT_TEEPEE_INPUTS[key]) target[key] = source[key];
  }
  // An unknown enum value (a string of the right type but not an allowed one) goes back to its default.
  for (const e of validateTeepeeInputs(merged)) {
    if (e.id.endsWith('-invalid') && e.field && typeof DEFAULT_TEEPEE_INPUTS[e.field] === 'string') {
      target[e.field] = DEFAULT_TEEPEE_INPUTS[e.field];
    }
  }
  return merged;
}

function load(): TeepeeInputs {
  try {
    const raw = localStorage.getItem(TEEPEE_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_TEEPEE_INPUTS };
    const parsed = JSON.parse(raw) as { inputs?: unknown } | null;
    return mergeSaved(parsed?.inputs);
  } catch {
    return { ...DEFAULT_TEEPEE_INPUTS };
  }
}

export function useTeepeeCalculator() {
  const [inputs, setInputs] = useState<TeepeeInputs>(load);

  useEffect(() => {
    try {
      localStorage.setItem(TEEPEE_STORAGE_KEY, JSON.stringify({ version: 1, inputs }));
    } catch {
      // Storage full or unavailable: the calculator still works, it just forgets.
    }
  }, [inputs]);

  const update = useCallback((patch: Partial<TeepeeInputs>) => setInputs((i) => ({ ...i, ...patch })), []);
  const reset = useCallback(() => setInputs({ ...DEFAULT_TEEPEE_INPUTS }), []);
  return { inputs, update, reset };
}
