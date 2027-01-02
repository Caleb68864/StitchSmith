/** In-app sewing reference: plain data, so pages, step links and tests share one copy. */

export type TopicId =
  | 'stitch-length' | 'stitch-patterns' | 'strap-ends' | 'webbing' | 'thread-needle' | 'troubleshooting'
  | 'machines' | 'seams-binding' | 'velcro' | 'grommets-stiffeners' | 'shrinkage' | 'patching' | 'cord-loops' | 'care';

/**
 * How far to trust a statement.
 *   stated:  printed in the source.
 *   derived: arithmetic on printed numbers.
 *   shop:    measured on a build, already used elsewhere in StitchSmith.
 */
export type Basis = 'stated' | 'derived' | 'shop';

export interface RefPoint {
  text: string;
  basis: Basis;
  /** Printed page(s) in FAA-H-8083-17A, e.g. "7-53". Required for stated and derived points. */
  page?: string;
}

export interface RefTable {
  caption: string;
  columns: string[];
  rows: string[][];
  page: string;
}

export type CalculatorId = 'strap-length' | 'patch' | 'cord-loop';

export interface RefTopic {
  id: TopicId;
  title: string;
  /** One or two sentences: the thing to remember. */
  summary: string;
  points: RefPoint[];
  tables?: RefTable[];
  calculator?: CalculatorId;
  /** What the source does not say, so nobody reads a gap as a rule. */
  gaps?: string[];
  tags: string[];
}
