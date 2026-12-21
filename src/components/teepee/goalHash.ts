import type { TeepeeGoal } from '../../lib/teepee/index.js';
import { isTeepeeGoal } from '../../state/useTeepeeCalculator.js';

/** `#/teepee?goal=size` gives `size`; any other hash, or an unknown goal, gives null. */
export function readGoalFromHash(hash: string): TeepeeGoal | null {
  const m = /^#\/?teepee\?(.*)$/.exec(hash);
  if (!m) return null;
  const goal = new URLSearchParams(m[1]).get('goal');
  return isTeepeeGoal(goal) ? goal : null;
}

/** Rewrites the hash in place (no history entry, no hashchange event). */
export function writeGoalToHash(goal: TeepeeGoal | null): void {
  window.history.replaceState(null, '', goal ? `#/teepee?goal=${goal}` : '#/teepee');
}

/** True while the address is the teepee page (with or without a query). */
export const isTeepeeHash = (hash: string): boolean => /^#\/?teepee(\?|$)/.test(hash);
