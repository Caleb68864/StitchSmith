// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { TOPICS, TOPIC_BY_ID, cordLoop, patchSize, searchTopics, stitchGuide, topicFromHash, topicHref, topicsForStep } from '../index.js';
import type { Step } from '../../pattern-engine/instructions/Step.js';
import { DEFAULT_PROJECTS } from './projects.js';

const step = (body: string, title = 'Sew'): Step => ({ id: body, title, body, dependsOn: [], refsPieces: [] });

describe('reference topics', () => {
  it('have unique ids, and every stated or derived point and table cites a page', () => {
    expect(TOPIC_BY_ID.size).toBe(TOPICS.length);
    for (const t of TOPICS) {
      expect(t.points.length).toBeGreaterThan(0);
      for (const p of t.points) {
        if (p.basis === 'shop') expect(p.page, p.text).toBeUndefined();
        else expect(p.page, p.text).toMatch(/^\d-\d+(, \d-\d+)*$/);
      }
      for (const table of t.tables ?? []) {
        expect(table.page).toBeTruthy();
        for (const r of table.rows) expect(r).toHaveLength(table.columns.length);
      }
    }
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
