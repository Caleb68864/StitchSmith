import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_TEEPEE_INPUTS, validateTeepeeInputs, type TeepeeGoal, type TeepeeInputs } from '../lib/teepee/index.js';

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

export const TEEPEE_GOALS: readonly TeepeeGoal[] = ['most', 'size', 'angle'];

export function isTeepeeGoal(v: unknown): v is TeepeeGoal {
  return typeof v === 'string' && (TEEPEE_GOALS as readonly string[]).includes(v);
}

/**
 * The inputs a goal pins: `size` plans in reverse, the other two forward. `most` is a single tarp, but
 * that is applied by the page for display only, so a joined-tarp set-up in `angle` survives a visit to `most`.
 */
export function goalPatch(goal: TeepeeGoal | null): Partial<TeepeeInputs> {
  if (goal === 'size') return { mode: 'reverse' };
  if (goal === 'most') return { mode: 'forward' };
  if (goal === 'angle') return { mode: 'forward' };
  return {};
}

interface State {
  inputs: TeepeeInputs;
  goal: TeepeeGoal | null;
}

function load(): State {
  try {
    const raw = localStorage.getItem(TEEPEE_STORAGE_KEY);
    if (!raw) return { inputs: { ...DEFAULT_TEEPEE_INPUTS }, goal: null };
    const parsed = JSON.parse(raw) as { inputs?: unknown; goal?: unknown } | null;
    const goal = isTeepeeGoal(parsed?.goal) ? parsed.goal : null;
    return { inputs: { ...mergeSaved(parsed?.inputs), ...goalPatch(goal) }, goal };
  } catch {
    return { inputs: { ...DEFAULT_TEEPEE_INPUTS }, goal: null };
  }
}

export function useTeepeeCalculator() {
  const [state, setState] = useState<State>(load);
  const { inputs, goal } = state;

  useEffect(() => {
    try {
      localStorage.setItem(TEEPEE_STORAGE_KEY, JSON.stringify({ version: 1, inputs, goal }));
    } catch {
      // Storage full or unavailable: the calculator still works, it just forgets.
    }
  }, [inputs, goal]);

  const update = useCallback(
    (patch: Partial<TeepeeInputs>) => setState((s) => ({ ...s, inputs: { ...s.inputs, ...patch } })),
    [],
  );
  const setGoal = useCallback(
    (next: TeepeeGoal | null) => setState((s) => ({ goal: next, inputs: { ...s.inputs, ...goalPatch(next) } })),
    [],
  );
  const reset = useCallback(
    () => setState((s) => ({ goal: s.goal, inputs: { ...DEFAULT_TEEPEE_INPUTS, ...goalPatch(s.goal) } })),
    [],
  );
  return { inputs, goal, update, setGoal, reset };
}
