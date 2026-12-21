import { useCallback, useEffect, useState } from 'react';
import { toDisplay, unitLabel, type SavedTarp, type TeepeeUnits } from '../lib/teepee/index.js';

export const SAVED_TARPS_STORAGE_KEY = 'stitchsmith.teepee.tarps';

const positive = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;

function load(): SavedTarp[] {
  try {
    const raw = localStorage.getItem(SAVED_TARPS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as { tarps?: unknown } | null;
    if (!parsed || !Array.isArray(parsed.tarps)) return [];
    const seen = new Set<string>();
    const out: SavedTarp[] = [];
    for (const t of parsed.tarps as Array<Record<string, unknown> | null>) {
      if (!t || typeof t !== 'object') continue;
      if (typeof t.id !== 'string' || t.id === '' || seen.has(t.id)) continue;
      if (typeof t.label !== 'string' || !positive(t.width) || !positive(t.length)) continue;
      seen.add(t.id);
      out.push({ id: t.id, label: t.label, width: t.width, length: t.length });
    }
    return out;
  } catch {
    return [];
  }
}

/** Whole or one-decimal number: 16, 4.5. */
const num = (v: number) => String(Number(v.toFixed(1)));

/** "16 × 20 ft" / "4 × 5 m" for a short × long pair in mm. */
export function tarpSizeText(width: number, length: number, units: TeepeeUnits): string {
  return `${num(toDisplay(width, units, 'big'))} × ${num(toDisplay(length, units, 'big'))} ${unitLabel(units, 'big')}`;
}

/** The user's own tarps, kept in the browser. Sizes are mm. */
export function useSavedTarps() {
  const [tarps, setTarps] = useState<SavedTarp[]>(load);

  useEffect(() => {
    try {
      localStorage.setItem(SAVED_TARPS_STORAGE_KEY, JSON.stringify({ version: 1, tarps }));
    } catch {
      // Storage full or unavailable: the list still works for this visit.
    }
  }, [tarps]);

  /** Adds a tarp (sides sorted, label trimmed; an empty label becomes the size). Returns false for a bad size. */
  const add = useCallback(
    (label: string, width: number, length: number, units: TeepeeUnits = 'ft'): boolean => {
      if (!positive(width) || !positive(length)) return false;
      const short = Math.min(width, length);
      const long = Math.max(width, length);
      const text = label.trim() || tarpSizeText(short, long, units);
      setTarps((list) => {
        const ids = new Set(list.map((t) => t.id));
        let n = list.length + 1;
        let id = `tarp-${Date.now().toString(36)}-${n}`;
        while (ids.has(id)) id = `tarp-${Date.now().toString(36)}-${++n}`;
        return [...list, { id, label: text, width: short, length: long }];
      });
      return true;
    },
    [],
  );

  const remove = useCallback((id: string) => setTarps((list) => list.filter((t) => t.id !== id)), []);

  return { tarps, add, remove };
}
