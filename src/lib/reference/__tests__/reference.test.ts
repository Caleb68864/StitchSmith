// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { SOURCES, TOPICS, TOPIC_BY_ID, citeLabel, cordLoop, isValidPage, sourcesForTopic, patchSize, searchTopics, stitchGuide, topicFromHash, topicHref, topicsForStep } from '../index.js';
import type { Step } from '../../pattern-engine/instructions/Step.js';
import { DEFAULT_PROJECTS } from './projects.js';

const step = (body: string, title = 'Sew'): Step => ({ id: body, title, body, dependsOn: [], refsPieces: [] });

describe('reference topics', () => {
  it('have unique ids, and every stated or derived point and table cites a page', () => {
    expect(TOPIC_BY_ID.size).toBe(TOPICS.length);
    for (const t of TOPICS) {
      expect(t.points.length).toBeGreaterThan(0);
      for (const p of t.points) {
        if (p.basis === 'shop') { expect(p.page, p.text).toBeUndefined(); expect(p.source, p.text).toBeUndefined(); }
        else expect(isValidPage(p.source ?? 'faa', p.page ?? ''), `${p.source ?? 'faa'} ${p.page}: ${p.text}`).toBe(true);
      }
      for (const table of t.tables ?? []) {
        expect(table.page !== undefined || table.rowCites !== undefined, table.caption).toBe(true);
        if (table.page !== undefined) expect(isValidPage(table.source ?? 'faa', table.page), table.caption).toBe(true);
        if (table.rowCites) {
          expect(table.rowCites).toHaveLength(table.rows.length);
          for (const c of table.rowCites) expect(isValidPage(c.source, c.page), `${table.caption}: ${c.source} ${c.page}`).toBe(true);
        }
        for (const r of table.rows) expect(r).toHaveLength(table.columns.length);
      }
      if (t.procedure) expect(isValidPage(t.procedure.source, t.procedure.page), t.id).toBe(true);
      for (const r of t.related ?? []) expect(TOPIC_BY_ID.get(r)?.related, `${t.id} -> ${r} links back`).toContain(t.id);
    }
  });

  it('holds each source to its own page style and rejects an unknown source', () => {
    expect(isValidPage('faa', '7-53')).toBe(true);
    expect(isValidPage('faa', '7-43 to 7-46, 7-54')).toBe(true);
    expect(isValidPage('tm-4-42-21', '13-4')).toBe(true);
    expect(isValidPage('tm-10-8400', '0015-4')).toBe(true);
    expect(isValidPage('navy-pr-3-2', '174')).toBe(true);
    expect(isValidPage('army-fabric-course', 'PDF 799, PDF 801')).toBe(true);
    expect(isValidPage('army-fabric-course', 'PDF 552-553')).toBe(true);
    // Wrong style for the source.
    expect(isValidPage('faa', '174')).toBe(false);
    expect(isValidPage('faa', '0015-4')).toBe(false);
    expect(isValidPage('tm-10-8400', '15-4')).toBe(false);
    expect(isValidPage('navy-pr-3-2', '11-13')).toBe(false);
    expect(isValidPage('army-fabric-course', '799')).toBe(false);
    expect(isValidPage('faa', '')).toBe(false);
    // Unknown source.
    expect(isValidPage('tm-9-999', '7-53')).toBe(false);
    expect(isValidPage('toString', '7-53')).toBe(false);
  });

  it('names the source in a citation unless it is the FAA handbook', () => {
    expect(citeLabel('7-53')).toBe('p. 7-53');
    expect(citeLabel('13-4', 'tm-4-42-21')).toBe('Army TM 4-42.21, p. 13-4');
    expect(citeLabel('PDF 799', 'army-fabric-course')).toBe('Army fabric repair course, PDF 799');
    for (const s of Object.values(SOURCES)) expect(s.url).toMatch(/^https:\/\//);
  });

  it('lists the sources a topic uses', () => {
    expect(sourcesForTopic(TOPIC_BY_ID.get('velcro')!).map((s) => s.id)).toEqual(['faa']);
  });

  it('round-trip through the hash and reject unknown topics', () => {
    for (const t of TOPICS) expect(topicFromHash(topicHref(t.id))).toBe(t.id);
    expect(topicFromHash('#/reference')).toBeNull();
    expect(topicFromHash('#/reference?topic=nope')).toBeNull();
    expect(topicFromHash('#/teepee?topic=velcro')).toBeNull();
  });

  it('search looks in tables and needs every word', () => {
    expect(searchTopics('skipped stitches').map((t) => t.id)).toContain('troubleshooting');
    expect(searchTopics('emery')[0].id).toBe('troubleshooting');
    expect(searchTopics('velcro zzz')).toHaveLength(0);
    expect(searchTopics('  ')).toHaveLength(TOPICS.length);
  });
});

describe('step links and stitch guide', () => {
  it('finds the joins a step names', () => {
    expect(topicsForStep(step('box-X or bartack it'))).toEqual(['stitch-patterns']);
    expect(topicsForStep(step('Fold the tail end 1.25" back over the ladderlock'))).toContain('strap-ends');
    expect(topicsForStep(step('Fold the back panel in half'))).toEqual([]);
    expect(topicsForStep(step('Set the grommet over its patch'))).toEqual(['grommets-stiffeners']);
  });

  it('gives no nylon advice to a pattern with no webbing or Velcro', () => {
    expect(stitchGuide([step('Bind the neck edge')])).toEqual([]);
    expect(stitchGuide([step('Box-X the tab'), step('Bind the edge')]).map((r) => r.id)).toEqual(['seams', 'tacks', 'binding']);
  });

  it.each(DEFAULT_PROJECTS)('$name: guide expected = $guide', ({ steps, guide }) => {
    expect(stitchGuide(steps()).length > 0).toBe(guide);
  });
});

describe('calculators', () => {
  it('patch: 2" damage is the handbook\'s 6" patch from a 7" square', () => {
    expect(patchSize(2)).toEqual({ finished: 6, cut: 7 });
  });
  it('cord loop: cut is 2X + 4', () => {
    expect(cordLoop(6)).toEqual({ tail: 5, cut: 16 });
  });
});
