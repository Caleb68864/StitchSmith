/**
 * Ticks for the learn-to-sew path, kept in this browser only. Storage is
 * best-effort: a private window or blocked site data must not stop the page,
 * so every read and write is guarded and the ticks still work for the session.
 */
export const LEARN_STORAGE_KEY = 'stitchsmith.learn.ticks';

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const storage = (): Store | null => {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
};

export function loadTicks(store: Store | null = storage()): Set<string> {
  try {
    const raw = store?.getItem(LEARN_STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(parsed) ? parsed.filter((k): k is string => typeof k === 'string') : []);
  } catch {
    return new Set();
  }
}

/** Returns false when the ticks could not be saved. */
export function saveTicks(ticks: ReadonlySet<string>, store: Store | null = storage()): boolean {
  try {
    if (!store) return false;
    if (ticks.size === 0) store.removeItem(LEARN_STORAGE_KEY);
    else store.setItem(LEARN_STORAGE_KEY, JSON.stringify([...ticks]));
    return true;
  } catch {
    return false;
  }
}
