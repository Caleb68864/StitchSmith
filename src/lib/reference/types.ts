/** In-app sewing reference: plain data, so pages, step links and tests share one copy. */

export type TopicId =
  | 'stitch-length' | 'stitch-patterns' | 'strap-ends' | 'webbing' | 'thread-needle' | 'troubleshooting' | 'thread-tension'
  | 'buckle-tabs' | 'machines' | 'seams-binding' | 'velcro' | 'grommets-stiffeners' | 'shrinkage' | 'patching' | 'cord-loops' | 'care';

/**
 * How far to trust a statement.
 *   stated:  printed in the source.
 *   derived: arithmetic on printed numbers.
 *   shop:    measured on a build, already used elsewhere in StitchSmith.
 */
export type Basis = 'stated' | 'derived' | 'shop';

/** A manual the reference cites. `faa` is the default wherever a source is left out. */
export type SourceId = 'faa' | 'tm-4-42-21' | 'tm-10-8400' | 'navy-pr-3-2' | 'army-fabric-course' | 'tm-10-269';

export interface RefSource {
  id: SourceId;
  title: string;
  /** Name used in a citation on screen, e.g. "Army TM 4-42.21". */
  short: string;
  url: string;
  /** One printed page in this source's own style, as a regular expression source. */
  pageToken: string;
  /** Put before the page in a citation: "p. " for printed pages, "" when the page carries its own prefix. */
  pagePrefix: string;
  /** What the figures were written for, shown wherever the source is used. */
  scope: string;
  /** Army manuals for cotton duck, cotton webbing and clothing: never nylon pack figures. */
  army?: boolean;
}

export interface Cite {
  source: SourceId;
  page: string;
}

export interface RefPoint {
  text: string;
  basis: Basis;
  /** Printed page(s) in the source's own style, e.g. "7-53". Required for stated and derived points. */
  page?: string;
  /** Defaults to `faa`. */
  source?: SourceId;
}

export interface RefTable {
  caption: string;
  columns: string[];
  rows: string[][];
  /** Page(s) for the whole table. Leave out only when every row has its own cite. */
  page?: string;
  /** Defaults to `faa`. */
  source?: SourceId;
  /** One cite per row, for a table that sets sources side by side. Shown as a last "Source" column. */
  rowCites?: Cite[];
}

export interface RefProcedure {
  title: string;
  steps: string[];
  source: SourceId;
  page: string;
}

export type DiagramId = 'box-x' | 'thread-tension';

export type CalculatorId = 'strap-length' | 'patch' | 'cord-loop' | 'buckle-tab';

export interface RefTopic {
  id: TopicId;
  title: string;
  /** One or two sentences: the thing to remember. */
  summary: string;
  points: RefPoint[];
  tables?: RefTable[];
  /** A drawing of ours, rendered by the page from the same data as the text. */
  diagram?: DiagramId;
  /** Numbered steps from one source, e.g. a sewing order. */
  procedure?: RefProcedure;
  calculator?: CalculatorId;
  /** Other topics worth opening next; link both ways. */
  related?: TopicId[];
  /** What the source does not say, so nobody reads a gap as a rule. */
  gaps?: string[];
  tags: string[];
}
