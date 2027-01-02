import type { Cite, RefSource, RefTopic, SourceId } from './types.js';

/**
 * Every manual the reference cites. Page style differs by source, so each
 * carries the pattern of one page in its own style; a test holds every
 * citation to it.
 */
export const SOURCES: Record<SourceId, RefSource> = {
  faa: {
    id: 'faa',
    title: 'Parachute Rigger Handbook, FAA-H-8083-17A (Change 1, December 2015)',
    short: 'FAA rigger handbook',
    url: 'https://www.faa.gov/sites/faa.gov/files/regulations_policies/handbooks_manuals/aviation/prh_change1.pdf',
    pageToken: '\\d-\\d+',
    pagePrefix: 'p. ',
    scope: 'Written for certificated parachute materials and repairs.',
  },
  'tm-4-42-21': {
    id: 'tm-4-42-21',
    title: 'TM 4-42.21 General Fabric Repair (US Army, 2013)',
    short: 'Army TM 4-42.21',
    url: 'https://ciehub.info/ref/TM/4-42x21_2013.pdf',
    pageToken: '\\d{1,2}-\\d+',
    pagePrefix: 'p. ',
    scope: 'Written for cotton duck, cotton webbing and clothing, not nylon pack fabric.',
    army: true,
  },
  'tm-10-8400': {
    id: 'tm-10-8400',
    title: 'TM 10-8400-201-23&P General Repair Procedures for Clothing (US Army, 2014)',
    short: 'Army TM 10-8400-201-23&P',
    url: 'https://ciehub.info/ref/TM/10-8400-201-23P_2014.pdf',
    pageToken: '\\d{4}-\\d+',
    pagePrefix: 'p. ',
    scope: 'Written for clothing repair, not nylon pack fabric.',
    army: true,
  },
  'navy-pr-3-2': {
    id: 'navy-pr-3-2',
    title: 'Aircrew Survival Equipmentman 3 & 2, NAVTRA 10358-E (US Navy, 1973)',
    short: 'Navy PR 3 & 2',
    url: 'https://archive.org/details/ERIC_ED101081',
    pageToken: '\\d{1,3}',
    pagePrefix: 'p. ',
    scope: 'A 1973 training manual. Its sewing machine pages describe a Singer 31-15 lockstitch machine.',
  },
  'army-fabric-course': {
    id: 'army-fabric-course',
    title: 'Fabric Repair Specialist 18-1 (US Army course, 1976)',
    short: 'Army fabric repair course',
    url: 'https://archive.org/details/ERIC_ED183835',
    pageToken: 'PDF \\d{1,4}(?:-\\d{1,4})?',
    pagePrefix: '',
    scope: 'A 1976 training course for cotton duck, cotton webbing and clothing repair. Cited by page of the PDF.',
    army: true,
  },
  'tm-10-269': {
    id: 'tm-10-269',
    title: 'TM 10-269 Repair of Canvas and Webbing (US Army, 1948)',
    short: 'Army TM 10-269',
    url: 'https://archive.org/details/tm-10-269-repair-of-canvas-and-webbing-1948',
    pageToken: '\\d{1,3}',
    pagePrefix: 'p. ',
    scope: 'A 1948 manual for cotton canvas and cotton webbing, not nylon pack fabric.',
    army: true,
  },
};

export const DEFAULT_SOURCE: SourceId = 'faa';

export function isSourceId(v: unknown): v is SourceId {
  return typeof v === 'string' && Object.prototype.hasOwnProperty.call(SOURCES, v);
}

/**
 * True when `page` is one page, a list, or a range ("7-43 to 7-46, 7-54") in
 * the source's own style. An unknown source is never valid.
 */
export function isValidPage(source: string, page: string): boolean {
  if (!isSourceId(source)) return false;
  const token = SOURCES[source].pageToken;
  return new RegExp(`^${token}(?:(?:, | to )${token})*$`).test(page);
}

/** "p. 7-53" for the FAA handbook; "Army TM 4-42.21, p. 13-4" for any other source. */
export function citeLabel(page: string, source: SourceId = DEFAULT_SOURCE): string {
  const s = SOURCES[source];
  const where = `${s.pagePrefix}${page}`;
  return source === DEFAULT_SOURCE ? where : `${s.short}, ${where}`;
}

/** The sources an open topic cites, FAA first, then in first-use order. */
export function sourcesForTopic(topic: RefTopic): RefSource[] {
  const cites: Cite[] = [
    ...topic.points.filter((p) => p.basis !== 'shop').map((p) => ({ source: p.source ?? DEFAULT_SOURCE, page: p.page ?? '' })),
    ...(topic.tables ?? []).flatMap((t) => [
      ...(t.page ? [{ source: t.source ?? DEFAULT_SOURCE, page: t.page }] : []),
      ...(t.rowCites ?? []),
    ]),
    ...(topic.procedure ? [{ source: topic.procedure.source, page: topic.procedure.page }] : []),
  ];
  const ids = [...new Set(cites.map((c) => c.source))];
  ids.sort((a, b) => Number(b === DEFAULT_SOURCE) - Number(a === DEFAULT_SOURCE));
  return ids.map((id) => SOURCES[id]);
}
