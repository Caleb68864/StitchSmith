/**
 * Learn-to-sew path: ten practice pieces in the order of the US Army course
 * "Fabric Repair Specialist 18-1" (1976), cited by PDF page. Plain data, so the
 * page, the print view and the tests share one copy.
 *
 * Only the measurements and the page numbers come from the course. Who each
 * step suits, the safety line and the projects to try next are ours and are
 * marked as ours on screen.
 */
import type { SourceId } from '../reference/types.js';

export const LEARN_SOURCE: SourceId = 'army-fabric-course';

export interface LearnCheck {
  /** Stable within a step: ticks are stored under `${step.id}:${check.id}`. */
  id: string;
  text: string;
  /** PDF page for a figure that has its own page, e.g. stitches per inch. */
  page?: string;
}

export interface LearnStep {
  id: string;
  n: number;
  title: string;
  /** A term a beginner may not know, explained once. */
  term?: string;
  cut: string;
  how: string[];
  checks: LearnCheck[];
  /** `course`: the course's shared check for machine seams. `ours`: our reading of this step's own measurements. */
  checksFrom: 'course' | 'ours';
  /** PDF page(s) in the course. */
  page: string;
  /** Our judgement, not the course's. */
  who: 'Child' | 'Child, supervised' | 'Older child';
  note?: string;
}

/** The course's pass check for every machine seam. */
export const MACHINE_PASS_CHECK: readonly LearnCheck[] = [
  { id: 'straight', text: 'The line is straight and even' },
  { id: 'backstitch', text: 'A 1" backstitch at each end (7/8" to 1 1/8" passes)' },
  { id: 'stitches', text: 'No loose or skipped stitches' },
  { id: 'lock', text: 'The threads lock in the middle of the fabric' },
  { id: 'puckers', text: 'No puckers' },
  { id: 'raw', text: 'No raw edge showing' },
];

const machine = (spi?: { range: string; page: string }): LearnCheck[] => [
  ...MACHINE_PASS_CHECK,
  ...(spi ? [{ id: 'spi', text: `${spi.range} stitches per inch`, page: spi.page }] : []),
];

export const LEARN_STEPS: readonly LearnStep[] = [
  {
    id: 'basting', n: 1, title: 'Basting by hand',
    term: 'Basting is a row of long hand stitches that holds a fold in place until it is sewn.',
    cut: 'One 8" x 8" square.',
    how: ['Draw three lines across the piece: 2", 1 1/2" and 1/2" from the top.', 'Fold on the 2" line.', 'Baste along it by hand. Make each stitch 1" long, with a 1/4" space between stitches.'],
    checks: [{ id: 'fold', text: 'The fold is on the 2" line' }, { id: 'length', text: 'Stitches are 1" long' }, { id: 'space', text: 'Spaces are 1/4"' }],
    checksFrom: 'ours', page: 'PDF 552-553', who: 'Child',
  },
  {
    id: 'felling', n: 2, title: 'Felling stitch by hand',
    term: 'A felling stitch is a small hand stitch that sews a folded edge down so it hardly shows.',
    cut: 'One 8" x 8" square.',
    how: ['Fold on the 2" line.', 'Turn the raw edge under 1/2".', 'Baste both folds first.', 'Sew small, nearly hidden stitches. The first one goes in under the fold, 1/8" from the edge.'],
    checks: [{ id: 'turn', text: 'The raw edge is turned under 1/2"' }, { id: 'basted', text: 'Both folds were basted first' }, { id: 'hidden', text: 'Stitches are small and nearly hidden' }],
    checksFrom: 'ours', page: 'PDF 563-564', who: 'Child',
  },
  {
    id: 'simple-seam', n: 3, title: 'Simple seam',
    cut: 'One 8" x 8" square, cut into two 4" x 8" pieces.',
    how: ['Lay the two pieces face to face.', 'Sew 1/2" from the edge.', 'Press the seam open.'],
    checks: machine(), checksFrom: 'course', page: 'PDF 799, PDF 801', who: 'Child, supervised',
  },
  {
    id: 'seam-1', n: 4, title: 'Seam 1, hem',
    term: 'A hem is an edge folded over and sewn down.',
    cut: 'One 4" x 8" piece.',
    how: ['Draw lines 1/2" and 1 1/2" from the edge.', 'Fold on the lines to make a 1" hem.', 'Sew 1/16" from the fold.'],
    checks: machine(), checksFrom: 'course', page: 'PDF 800-801', who: 'Child, supervised',
  },
  {
    id: 'seam-2', n: 5, title: 'Seam 2, folded edge on top',
    cut: 'Two 4" x 8" pieces.',
    how: ['Fold one edge of the first piece under 1/2".', 'Draw a line 1/2" from the edge of the second piece. Lay the fold on that line.', 'Sew 1/4" from the fold.'],
    checks: machine(), checksFrom: 'course', page: 'PDF 806-807', who: 'Child, supervised',
  },
  {
    id: 'seam-3', n: 6, title: 'Seam 3, topstitched seam',
    term: 'Topstitching is a row of stitches sewn from the right side, where it shows.',
    cut: 'Two 4" x 8" pieces.',
    how: ['Sew a simple seam 1/2" from the edge.', 'Fold it over.', 'Topstitch 1/4" from the seam.'],
    checks: machine({ range: '12 to 14', page: 'PDF 812' }), checksFrom: 'course', page: 'PDF 812-813', who: 'Child, supervised',
  },
  {
    id: 'seam-6', n: 7, title: 'Seam 6, turned edge',
    cut: 'Two 4" x 8" pieces.',
    how: ['Sew a simple seam 1/2" from the edge.', 'Press it open.', 'Turn the piece and roll the seam to the edge.', 'Topstitch 1/4" from the edge.'],
    checks: machine(), checksFrom: 'course', page: 'PDF 833-834', who: 'Older child',
  },
  {
    id: 'seam-5', n: 8, title: 'Seam 5, lapped and topstitched',
    cut: 'Two 4" x 8" pieces.',
    how: ['Sew a simple seam 1/2" from the edge.', 'Fold the other edge under 1/2", so that it laps the seam by 1/8".', 'Sew 1/16" from the fold.'],
    checks: machine({ range: '14 to 16', page: 'PDF 825' }), checksFrom: 'course', page: 'PDF 825-826', who: 'Older child',
  },
  {
    id: 'seam-4', n: 9, title: 'Seam 4, interlocked',
    cut: 'Two 4" x 8" pieces.',
    how: ['Fold one edge under 1/4".', 'Draw a line 1/2" from the edge of the other piece. Lay the fold on that line and sew 1/16" from the fold.', 'Turn the work over. Fold the other edge 1/4" under and sew 1/16" from that fold.'],
    checks: machine({ range: '12 to 14', page: 'PDF 818' }), checksFrom: 'course', page: 'PDF 818-820', who: 'Older child',
    note: 'The course calls this the hardest seam, so it comes last of the seams here.',
  },
  {
    id: 'top-patch', n: 10, title: 'Simple top patch',
    cut: 'One 8" x 8" base and a smaller patch.',
    how: ['Turn the edges of the patch under 1/2".', 'Lay it on the base and sew 1/16" from the fold.', 'Backstitch 1".'],
    checks: [{ id: 'turn', text: 'The patch edges are turned under 1/2"' }, { id: 'edge', text: 'The stitching is 1/16" from the fold' }, { id: 'backstitch', text: 'The backstitch is 1" long' }],
    checksFrom: 'ours', page: 'PDF 843-848', who: 'Older child',
  },
];

export const LEARN_ORDER_NOTE =
  'The course teaches its seams in number order: 1, 2, 3, 4, 5, 6. It calls seam 4 the hardest, so here seam 4 comes last of the seams. The order of everything else follows the course.';

export const LEARN_NOT_OFFICIAL =
  'This is our own practice page. It is not an official Army course, and finishing it earns no certificate.';

export const LEARN_SAFETY =
  'Our safety note, not the course\'s: needles, scissors and irons can hurt. An adult runs the iron, and stays beside a child at the sewing machine. Keep fingers clear of the needle and stop the machine before reaching in.';

export const LEARN_WHO_NOTE = 'Who each step suits is our suggestion, not the course\'s. You know the learner best.';

/** Our suggestion: the generators with the fewest pieces and steps in their default project. */
export const LEARN_NEXT: readonly { route: string; title: string; why: string }[] = [
  { route: 'beanie', title: 'Beanie', why: 'Two pattern pieces and three steps.' },
  { route: 'book-cover', title: 'Book Cover', why: 'Three pieces, five steps, straight seams and hems.' },
  { route: 'roll-top', title: 'Roll-Top Stuff Sack', why: 'One piece, sewn with straight seams. It has more steps, so take it last.' },
];

/** What the brief's course pages do not give us. Shown on the page so nobody reads a gap as a rule. */
export const LEARN_GAPS: readonly string[] = [
  'We have no page number for the shared pass check on machine seams, so it is credited to the course as a whole.',
  'The ticks on the two hand stitches and the patch are our reading of the measurements on those pages, not a check list from the course.',
  'Stitches per inch are recorded only for seams 3, 4 and 5.',
  'Fabric, thread and needle for the practice pieces are not recorded here.',
];

export function stepDone(step: LearnStep, ticks: ReadonlySet<string>): boolean {
  return step.checks.every((c) => ticks.has(tickKey(step, c)));
}

export function tickKey(step: LearnStep, check: LearnCheck): string {
  return `${step.id}:${check.id}`;
}
