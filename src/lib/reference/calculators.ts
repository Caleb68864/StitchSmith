/** Small length calculators from the reference. Unit-free except where a constant is in inches. */

/** Cut size of a turned-edge patch, inches: damage + margin each side + allowance each side (p. 7-18). */
export function patchSize(damageIn: number, marginIn = 2, allowanceIn = 0.5): { finished: number; cut: number } {
  const finished = damageIn + 2 * marginIn;
  return { finished, cut: finished + 2 * allowanceIn };
}

/** Double-eyed spliced cord, inches: X in the middle, X/2 + 2 at each end (p. 7-82). */
export function cordLoop(finishedIn: number): { tail: number; cut: number } {
  const tail = finishedIn / 2 + 2;
  return { tail, cut: finishedIn + 2 * tail };
}
