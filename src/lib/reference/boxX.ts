/**
 * Box-X sewing order (Army TM 4-42.21, p. 13-4, para 13-8 and Figure 13-6),
 * with the hardware to the left. The corner sequence is the single source: the
 * step text and the diagram are both built from it, so they cannot disagree.
 */
import type { RefProcedure } from './types.js';

export type Corner = 'UR' | 'LR' | 'LL' | 'UL';

/** One continuous line of stitching, corner to corner. */
export const BOX_X_SEQUENCE: readonly Corner[] = ['UR', 'LR', 'LL', 'UL', 'UR', 'LL', 'UL', 'LR', 'UR'];

/** Each printed step as a run of the sequence: `from` and `to` are indexes into it. Step 1 is the start point. */
export const BOX_X_STEP_RUNS: readonly { n: number; from: number; to: number }[] = [
  { n: 1, from: 0, to: 0 },
  { n: 2, from: 0, to: 4 },
  { n: 3, from: 4, to: 5 },
  { n: 4, from: 5, to: 6 },
  { n: 5, from: 6, to: 7 },
  { n: 6, from: 7, to: 8 },
];

export const BOX_X_START_INSET = '1/4"';

const NAME: Record<Corner, string> = { UR: 'upper right', LR: 'lower right', LL: 'lower left', UL: 'upper left' };

/** Corners are numbered in the order the needle first reaches them: 1 is the start. */
export function cornerNumber(c: Corner): number {
  return BOX_X_SEQUENCE.indexOf(c) + 1;
}

const named = (c: Corner) => `${NAME[c]} (${cornerNumber(c)})`;

export interface BoxXStep { n: number; text: string }

export function boxXSteps(): BoxXStep[] {
  const last = BOX_X_STEP_RUNS[BOX_X_STEP_RUNS.length - 1].n;
  return BOX_X_STEP_RUNS.map(({ n, from, to }) => {
    const a = BOX_X_SEQUENCE[from];
    const b = BOX_X_SEQUENCE[to];
    let text: string;
    if (to === from) {
      text = `Start at the ${named(a)} corner, ${BOX_X_START_INSET} from the edge. Backstitch.`;
    } else if (to - from > 1) {
      const via = BOX_X_SEQUENCE.slice(from + 1, to).map(named).join(', ');
      text = `Sew clockwise round all four sides, pivoting on the needle at each corner: ${via}, back to ${named(b)}.`;
    } else if (a[1] === b[1]) {
      text = `${a[0] === 'L' ? 'Up' : 'Down'} over the side seam to the ${named(b)}.`;
    } else {
      text = `Diagonal from the ${named(a)} to the ${named(b)}.`;
    }
    return { n, text: n === last && to !== from ? `${text} Backstitch.` : text };
  });
}

export interface BoxXBox { left: number; right: number; top: number; bottom: number }

export function cornerPoint(c: Corner, box: BoxXBox): [number, number] {
  return [c[1] === 'R' ? box.right : box.left, c[0] === 'U' ? box.top : box.bottom];
}

export interface BoxXLeg {
  /** Printed step this leg belongs to. */
  step: number;
  from: Corner;
  to: Corner;
  /** True when this edge was already sewn by an earlier leg. */
  repeat: boolean;
  /** Where to draw it. A repeat pass is shifted outward by `repeatGap` so both passes show. */
  a: [number, number];
  b: [number, number];
}

/** The legs of the stitch line in sewing order, placed on a box drawn with y down (screen coordinates). */
export function boxXLegs(box: BoxXBox, repeatGap = 0): BoxXLeg[] {
  const seen = new Set<string>();
  const legs: BoxXLeg[] = [];
  for (let i = 0; i + 1 < BOX_X_SEQUENCE.length; i++) {
    const from = BOX_X_SEQUENCE[i];
    const to = BOX_X_SEQUENCE[i + 1];
    const key = [from, to].sort().join('-');
    const repeat = seen.has(key);
    seen.add(key);
    const a = cornerPoint(from, box);
    const b = cornerPoint(to, box);
    if (repeat && a[0] === b[0]) {
      const dx = a[0] === box.right ? repeatGap : -repeatGap;
      a[0] += dx;
      b[0] += dx;
    }
    legs.push({ step: BOX_X_STEP_RUNS.find((r) => r.to > r.from && i >= r.from && i < r.to)!.n, from, to, repeat, a, b });
  }
  return legs;
}

export const BOX_X_PROCEDURE: RefProcedure = {
  title: 'Box-X sewing order, hardware to the left',
  steps: boxXSteps().map((s) => s.text),
  source: 'tm-4-42-21',
  page: '13-4',
};
