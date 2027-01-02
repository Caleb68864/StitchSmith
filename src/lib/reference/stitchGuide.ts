/**
 * Connects a pattern's own steps to the reference: which topics a step touches,
 * and a short stitch guide for the joins the pattern actually uses.
 */
import type { Step } from '../pattern-engine/instructions/Step.js';
import type { TopicId } from './types.js';

const text = (s: Step) => `${s.title} ${s.body}`;

const MATCHERS: { topic: TopicId; re: RegExp }[] = [
  { topic: 'stitch-patterns', re: /\bbox[- ](x|stitch)|\bbar[- ]?tack/i },
  { topic: 'strap-ends', re: /\b(ladderlock|tri-?glide)\b|\bfold\b[^.]{0,60}\bback\b[^.]{0,40}\b(buckle|hardware|ladderlock|tri-?glide|side[- ]release)/i },
  // A chape, or a tab named for its buckle or ring. A bare "tab" is too common to link.
  { topic: 'buckle-tabs', re: /\bchapes?\b|\b(buckle|d-?ring)\s+tabs?\b/i },
  { topic: 'velcro', re: /\bvelcro\b|\bhook[- ]and[- ]loop\b|\bloop field\b/i },
  { topic: 'grommets-stiffeners', re: /\bgrommet|\bstiffener/i },
  { topic: 'seams-binding', re: /\bbind(ing)?\b|\bbound\b|\bedge[- ]tap|\bflat[- ]felled\b|\bfrench seam/i },
];

export function topicsForStep(step: Step): TopicId[] {
  return MATCHERS.filter((m) => m.re.test(text(step))).map((m) => m.topic);
}

export interface StitchGuideRow {
  id: string;
  join: string;
  stitch: string;
  spi: string;
  note: string;
  topic: TopicId;
}

const ROWS: { when: TopicId; row: StitchGuideRow }[] = [
  { when: 'stitch-patterns', row: { id: 'tacks', join: 'Box-X and bar tacks', stitch: 'Straight box-X; bar tack or tight zigzag', spi: '42 in a 1" tack on webbing; 28 in a 3/8" clothing tack on pockets and light loops', note: 'Mark it first. Fresh needle for webbing.', topic: 'stitch-patterns' } },
  { when: 'seams-binding', row: { id: 'binding', join: 'Edge binding', stitch: 'Double needle with a folder, or two single passes', spi: '5 to 11', note: 'Sew the rows in the order the step gives.', topic: 'seams-binding' } },
  { when: 'velcro', row: { id: 'velcro', join: 'Velcro', stitch: 'Straight, 1/8" from the edge', spi: '7 to 11', note: 'Center row at 1" wide and up.', topic: 'velcro' } },
];

/**
 * Empty for patterns with none of these joins (a beanie, a skirt): the figures
 * come from nylon gear and would be wrong advice there.
 */
export function stitchGuide(steps: Step[]): StitchGuideRow[] {
  const used = new Set(steps.flatMap(topicsForStep));
  const rows = ROWS.filter((r) => used.has(r.when)).map((r) => r.row);
  if (!used.has('stitch-patterns') && !used.has('velcro')) return [];
  return [
    { id: 'seams', join: 'Nylon fabric seams', stitch: 'Straight lockstitch', spi: '7 to 11', note: 'E (69) thread, size 18 needle or larger. Test on a scrap stack.', topic: 'stitch-length' },
    ...rows,
  ];
}
