/**
 * Strap end allowances: webbing used up by a fold is not free length, so it is
 * added to the cut.
 *
 * Hardware fold: 1.25" back over the bar.
 * Folded stop end: FAA-H-8083-17A p. 7-53. Mark 3.50" from the end, fold the end
 * to the mark, fold once more for three layers, sew across. With equal layers
 * of mark / 2 the finished length drops by (layers - 1) x mark / 2, which for
 * the handbook's numbers is its stated 3.50" roll-back allowance.
 */
const IN = 25.4;

export const DEFAULT_HARDWARE_FOLD_MM = 1.25 * IN;
export const DEFAULT_STOP_FOLD_MARK_MM = 3.5 * IN;
export const STOP_FOLD_LAYERS = 3;

/** Finished length lost to a folded stop end. */
export function stopFoldTakeUp(markMm: number, layers: number = STOP_FOLD_LAYERS): number {
  return Math.max(0, layers - 1) * (markMm / 2);
}

export interface StrapCutInput {
  /** Finished length wanted, hardware to hardware (or to the finished stop). */
  finishedMm: number;
  /** Ends folded over hardware and sewn. */
  hardwareFolds: number;
  hardwareFoldMm?: number;
  /** Ends finished with a folded stop. */
  stopEnds: number;
  stopMarkMm?: number;
}

/** Cut length of a plain webbing strap. */
export function strapCutLength(i: StrapCutInput): number {
  return i.finishedMm
    + i.hardwareFolds * (i.hardwareFoldMm ?? DEFAULT_HARDWARE_FOLD_MM)
    + i.stopEnds * stopFoldTakeUp(i.stopMarkMm ?? DEFAULT_STOP_FOLD_MARK_MM);
}
