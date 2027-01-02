/**
 * Thread tension by what the seam looks like (Navy PR 3 & 2, p. 174, the text
 * describing its Figure 11-13). One list feeds the table, the three drawings
 * and their captions.
 */

export type TensionCaseId = 'balanced' | 'needle-tight' | 'bobbin-tight';

/** Where the two threads lock: inside the fabric, or pulled out to one face. */
export type LockAt = 'middle' | 'top' | 'underside';

export interface TensionCase {
  id: TensionCaseId;
  title: string;
  see: string;
  cause: string;
  fix: string;
  lock: LockAt;
}

export const TENSION_CASES: readonly TensionCase[] = [
  { id: 'balanced', title: 'Balanced', see: 'Threads lock in the middle of the fabric', cause: 'Balanced', fix: 'Leave it', lock: 'middle' },
  { id: 'needle-tight', title: 'Needle thread straight on top', see: 'Needle thread lies straight along the top, with small loops showing there', cause: 'Needle tension too tight, or bobbin too loose', fix: 'Loosen needle tension first', lock: 'top' },
  { id: 'bobbin-tight', title: 'Bobbin thread straight underneath', see: 'Bobbin thread lies straight along the underside', cause: 'Bobbin tension too tight, or needle too loose', fix: 'Tighten needle tension first', lock: 'underside' },
];

export const TENSION_PAGE = '174';

export interface SeamSection {
  /** Top and underside faces of the fabric stack, y down. */
  top: number;
  bottom: number;
  left: number;
  right: number;
  /** x of each needle hole. */
  holes: number[];
}

export interface ThreadPaths {
  /** SVG path data. */
  needle: string;
  bobbin: string;
  /** y where the needle thread runs along the top face and the bobbin thread along the underside. */
  needleRun: number;
  bobbinRun: number;
  /** Deepest point of the needle thread and highest point of the bobbin thread. */
  needleReach: number;
  bobbinReach: number;
}

const LIE = 3; // a thread lying on a face sits this far outside it
const HALF = 3; // half-width of a loop
const PASS = 4; // how far each loop passes through the other

/**
 * Cross-section of a lockstitch seam. The needle thread runs along the top and
 * dips at each hole; the bobbin thread runs along the underside and rises to
 * meet it. A thread that lies straight has no dips at all.
 */
export function threadPaths(lock: LockAt, s: SeamSection): ThreadPaths {
  const needleRun = s.top - LIE;
  const bobbinRun = s.bottom + LIE;
  const mid = (s.top + s.bottom) / 2;
  const needleReach = lock === 'middle' ? mid + PASS : lock === 'top' ? needleRun : bobbinRun + PASS + 1;
  const bobbinReach = lock === 'middle' ? mid - PASS : lock === 'underside' ? bobbinRun : needleRun - PASS - 1;
  const run = (y: number, reach: number) => {
    let d = `M ${s.left} ${y}`;
    if (reach !== y) {
      const dir = Math.sign(reach - y);
      for (const x of s.holes) {
        const turn = reach - dir * HALF;
        d += ` L ${x - HALF} ${y} L ${x - HALF} ${turn} A ${HALF} ${HALF} 0 0 ${dir > 0 ? 0 : 1} ${x + HALF} ${turn} L ${x + HALF} ${y}`;
      }
    }
    return `${d} L ${s.right} ${y}`;
  };
  return { needle: run(needleRun, needleReach), bobbin: run(bobbinRun, bobbinReach), needleRun, bobbinRun, needleReach, bobbinReach };
}
