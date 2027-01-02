/** Small length calculators from the reference. Unit-free except where a constant is in inches. */
import type { Cite } from './types.js';

/** Cut size of a turned-edge patch, inches: damage + margin each side + allowance each side (p. 7-18). */
export function patchSize(damageIn: number, marginIn = 2, allowanceIn = 0.5): { finished: number; cut: number } {
  const finished = damageIn + 2 * marginIn;
  return { finished, cut: finished + 2 * allowanceIn };
}

export type PatchFabric = 'nylon' | 'canvas' | 'clothing';

export interface PatchRule {
  fabric: PatchFabric;
  label: string;
  /** Cut this far past the damage on each side, inches. */
  cutPastIn: number;
  /** Turn this much under on each edge, inches. */
  turnUnderIn: number;
  /** Stitch row distance from the fold, as printed; null where the source does not say. */
  stitchFromFold: string | null;
  cites: Cite[];
}

/**
 * Nylon: FAA p. 7-18 (2" past the damage plus a 1/2" allowance). Canvas and
 * clothing: Army TM 4-42.21, written for cotton duck and clothing.
 */
export const PATCH_RULES: Record<PatchFabric, PatchRule> = {
  nylon: { fabric: 'nylon', label: 'Nylon ripstop', cutPastIn: 2.5, turnUnderIn: 0.5, stitchFromFold: null, cites: [{ source: 'faa', page: '7-18' }] },
  canvas: { fabric: 'canvas', label: 'Canvas', cutPastIn: 2.75, turnUnderIn: 0.75, stitchFromFold: '1/8"', cites: [{ source: 'tm-4-42-21', page: '9-2' }, { source: 'tm-4-42-21', page: '9-3' }] },
  clothing: { fabric: 'clothing', label: 'Clothing', cutPastIn: 2.5, turnUnderIn: 0.5, stitchFromFold: '1/16"', cites: [{ source: 'tm-4-42-21', page: '4-5' }] },
};

export interface PatchCut {
  cut: { width: number; height: number };
  finished: { width: number; height: number };
  /** Finished patch past the damage on each side: cut past minus turn under. */
  overlap: number;
}

/** Turned-edge patch for damage of a given width and height, inches. */
export function patchFor(fabric: PatchFabric, widthIn: number, heightIn: number): PatchCut {
  const r = PATCH_RULES[fabric];
  const side = (d: number) => ({ cut: d + 2 * r.cutPastIn, finished: d + 2 * (r.cutPastIn - r.turnUnderIn) });
  const w = side(widthIn);
  const h = side(heightIn);
  return { cut: { width: w.cut, height: h.cut }, finished: { width: w.finished, height: h.finished }, overlap: r.cutPastIn - r.turnUnderIn };
}

/** Double-eyed spliced cord, inches: X in the middle, X/2 + 2 at each end (p. 7-82). */
export function cordLoop(finishedIn: number): { tail: number; cut: number } {
  const tail = finishedIn / 2 + 2;
  return { tail, cut: finishedIn + 2 * tail };
}

/** How a buckle tab (chape) is folded, Army TM 4-42.21 p. 13-2, paras 13-4 to 13-7. */
export type BuckleTabFold = 1 | 2 | 3 | 4;

export const BUCKLE_TAB_FOLDS: readonly { fold: BuckleTabFold; cut: string; result: string }[] = [
  { fold: 1, cut: '2 x L', result: 'Folded once through the hardware, both ends raw' },
  { fold: 2, cut: '2 x L', result: 'One end left 1" to 2" short of the other, the other end folded under so the ends butt' },
  { fold: 3, cut: '2 x L + 1" to 2"', result: 'As type 2, but the ends overlap' },
  { fold: 4, cut: '4 x L', result: 'Folded in half first, then through the hardware: double webbing, no raw end at the fold' },
];

/** Type 3 overlap, inches. The range is the manual's; the default is our midpoint, not a printed figure. */
export const BUCKLE_TAB_EXTRA = { min: 1, max: 2, ours: 1.5 } as const;

export interface BuckleTabCut {
  /** Cut length of one tab, inches, with the chosen overlap for type 3. */
  each: number;
  /** The manual's range for one tab. Equal unless the fold is type 3. */
  min: number;
  max: number;
  /** Webbing for the whole batch. */
  total: number;
}

/**
 * Cut length of a buckle tab of finished length L, inches. Returns a message
 * instead of a number for input the manual's arithmetic does not cover.
 */
export function buckleTabCut(finishedIn: number, fold: BuckleTabFold, extraIn: number = BUCKLE_TAB_EXTRA.ours, quantity = 1): BuckleTabCut | string {
  if (!Number.isFinite(finishedIn) || finishedIn <= 0) return 'Enter a finished length above 0.';
  if (!Number.isInteger(quantity) || quantity < 1) return 'Enter a whole number of tabs, 1 or more.';
  if (fold !== 3) {
    const each = (fold === 4 ? 4 : 2) * finishedIn;
    return { each, min: each, max: each, total: each * quantity };
  }
  if (!Number.isFinite(extraIn) || extraIn < BUCKLE_TAB_EXTRA.min || extraIn > BUCKLE_TAB_EXTRA.max) return 'The manual gives 1" to 2" of overlap. Enter a number in that range.';
  const each = 2 * finishedIn + extraIn;
  return { each, min: 2 * finishedIn + BUCKLE_TAB_EXTRA.min, max: 2 * finishedIn + BUCKLE_TAB_EXTRA.max, total: each * quantity };
}
