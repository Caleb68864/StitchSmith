// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { TENSION_CASES, threadPaths, PATCH_RULES, inchFraction, patchFor, BUCKLE_TAB_FOLDS, buckleTabCut, BOX_X_SEQUENCE, BOX_X_STEP_RUNS, boxXLegs, boxXSteps, cornerPoint, SOURCES, TOPICS, TOPIC_BY_ID, citeLabel, cordLoop, isValidPage, sourcesForTopic, patchSize, searchTopics, stitchGuide, topicFromHash, topicHref, topicsForStep } from '../index.js';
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
    expect(topicsForStep(step('Sew the chape to the panel'))).toEqual(['buckle-tabs']);
    expect(topicsForStep(step('Fold the buckle tab and pin it'))).toEqual(['buckle-tabs']);
    expect(topicsForStep(step('Sew each D-ring tab down'))).toEqual(['buckle-tabs']);
    expect(topicsForStep(step('Fold the pull tab under and sew the tabs on'))).toEqual([]);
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

describe('box-X sewing order', () => {
  const box = { left: 0, right: 30, top: 0, bottom: 10 };

  it('follows the Army corner sequence', () => {
    expect([...BOX_X_SEQUENCE]).toEqual(['UR', 'LR', 'LL', 'UL', 'UR', 'LL', 'UL', 'LR', 'UR']);
  });

  it('draws a path that follows the sequence, leg by leg', () => {
    const legs = boxXLegs(box);
    expect(legs).toHaveLength(BOX_X_SEQUENCE.length - 1);
    legs.forEach((leg, i) => {
      expect([leg.from, leg.to]).toEqual([BOX_X_SEQUENCE[i], BOX_X_SEQUENCE[i + 1]]);
      expect(leg.a).toEqual(cornerPoint(BOX_X_SEQUENCE[i], box));
      expect(leg.b).toEqual(cornerPoint(BOX_X_SEQUENCE[i + 1], box));
      if (i > 0) expect(leg.a).toEqual(legs[i - 1].b);
    });
    expect(legs.map((l) => l.step)).toEqual([2, 2, 2, 2, 3, 4, 5, 6]);
  });

  it('goes clockwise on screen and sews only the two short sides twice', () => {
    const ring = boxXLegs(box).slice(0, 4);
    // Shoelace sum with y down: positive is clockwise as drawn.
    expect(ring.reduce((s, l) => s + (l.a[0] * l.b[1] - l.b[0] * l.a[1]), 0)).toBeGreaterThan(0);
    const repeats = boxXLegs(box, 2).filter((l) => l.repeat);
    expect(repeats.map((l) => `${l.from}-${l.to}`)).toEqual(['LL-UL', 'LR-UR']);
    // A repeat pass is drawn just outside the first, never on a diagonal.
    expect(repeats.map((l) => l.a[0])).toEqual([-2, 32]);
  });

  it('writes the six steps from the same sequence', () => {
    const steps = boxXSteps();
    expect(steps.map((s) => s.n)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(BOX_X_STEP_RUNS.slice(1).every((r, i) => r.from === BOX_X_STEP_RUNS[i].to)).toBe(true);
    expect(steps[0].text).toBe('Start at the upper right (1) corner, 1/4" from the edge. Backstitch.');
    expect(steps[1].text).toBe('Sew clockwise round all four sides, pivoting on the needle at each corner: lower right (2), lower left (3), upper left (4), back to upper right (1).');
    expect(steps[2].text).toBe('Diagonal from the upper right (1) to the lower left (3).');
    expect(steps[3].text).toBe('Up over the side seam to the upper left (4).');
    expect(steps[4].text).toBe('Diagonal from the upper left (4) to the lower right (2).');
    expect(steps[5].text).toBe('Up over the side seam to the upper right (1). Backstitch.');
  });

  it('is in the stitch patterns topic, cited to the Army manual, with the old gap gone', () => {
    const t = TOPIC_BY_ID.get('stitch-patterns')!;
    expect(t.procedure).toMatchObject({ source: 'tm-4-42-21', page: '13-4' });
    expect(t.procedure!.steps).toEqual(boxXSteps().map((s) => s.text));
    expect(t.gaps!.join(' ')).not.toMatch(/No dimensions are given for a W-W or box-X/);
    expect(t.gaps!.join(' ')).toMatch(/box length/);
    expect(sourcesForTopic(t).map((s) => s.id).slice(0, 2)).toEqual(['faa', 'tm-4-42-21']);
  });
});

describe('bar tack sizes', () => {
  const table = TOPIC_BY_ID.get('stitch-patterns')!.tables![0];

  it('shows the clothing tack and the parachute tack, each with its own source', () => {
    const small = table.rows.findIndex((r) => r[2] === '3/8" x 1/8"');
    const big = table.rows.findIndex((r) => r[2] === '1" long');
    expect(table.rows[small]).toEqual(['Clothing', 'Default', '3/8" x 1/8"', '28']);
    expect(table.rowCites![small]).toEqual({ source: 'tm-10-8400', page: '0015-4' });
    expect(table.rows[big]).toEqual(['Parachute gear', 'Containers', '1" long', '42']);
    expect(table.rowCites![big].source).toBe('faa');
  });

  it('does not invent a count for the 1/2" and 3/4" tacks', () => {
    for (const r of table.rows.filter((x) => x[2] === '1/2" long' || x[2] === '3/4" long')) expect(r[3]).toBe('Not stated on that page');
  });

  it('the stitch guide no longer implies 42 stitches for every tack', () => {
    const row = stitchGuide([step('Bar tack the loop')]).find((r) => r.id === 'tacks')!;
    expect(row.spi).toMatch(/42 in a 1" tack on webbing/);
    expect(row.spi).toMatch(/28 in a 3\/8" clothing tack/);
  });
});

describe('buckle tab cut length', () => {
  it('L = 2" gives 4", 4", 5" to 6" and 8"', () => {
    expect(buckleTabCut(2, 1)).toMatchObject({ each: 4, min: 4, max: 4 });
    expect(buckleTabCut(2, 2)).toMatchObject({ each: 4, min: 4, max: 4 });
    expect(buckleTabCut(2, 3)).toMatchObject({ each: 5.5, min: 5, max: 6 });
    expect(buckleTabCut(2, 3, 1)).toMatchObject({ each: 5 });
    expect(buckleTabCut(2, 3, 2)).toMatchObject({ each: 6 });
    expect(buckleTabCut(2, 4)).toMatchObject({ each: 8, min: 8, max: 8 });
  });

  it('totals a batch', () => {
    expect(buckleTabCut(2, 4, undefined, 3)).toMatchObject({ each: 8, total: 24 });
    expect(buckleTabCut(3, 3, 1.5, 4)).toMatchObject({ each: 7.5, total: 30 });
  });

  it('answers zero, negative and out-of-range input with a message', () => {
    expect(buckleTabCut(0, 1)).toMatch(/above 0/);
    expect(buckleTabCut(-2, 4)).toMatch(/above 0/);
    expect(buckleTabCut(NaN, 1)).toMatch(/above 0/);
    expect(buckleTabCut(2, 3, 0.5)).toMatch(/1" to 2"/);
    expect(buckleTabCut(2, 3, 2.25)).toMatch(/1" to 2"/);
    expect(buckleTabCut(2, 1, 9)).toMatchObject({ each: 4 });
    expect(buckleTabCut(2, 1, 1.5, 0)).toMatch(/whole number/);
    expect(buckleTabCut(2, 1, 1.5, 1.5)).toMatch(/whole number/);
  });

  it('topic table comes from the same fold data and links both ways with strap ends', () => {
    const t = TOPIC_BY_ID.get('buckle-tabs')!;
    expect(t.tables![0].rows).toHaveLength(BUCKLE_TAB_FOLDS.length);
    expect(t.tables![0]).toMatchObject({ source: 'tm-4-42-21', page: '13-2' });
    expect(t.related).toContain('strap-ends');
    expect(TOPIC_BY_ID.get('strap-ends')!.related).toContain('buckle-tabs');
    expect(searchTopics('chape').map((x) => x.id)).toEqual(['buckle-tabs']);
  });
});

describe('patch by fabric', () => {
  it('nylon is unchanged: 2" damage gives a 7" cut and a 6" finish', () => {
    expect(patchFor('nylon', 2, 2)).toMatchObject({ cut: { width: 7, height: 7 }, finished: { width: 6, height: 6 }, overlap: 2 });
    expect(patchFor('nylon', 2, 2).cut.width).toBe(patchSize(2).cut);
    expect(patchFor('nylon', 2, 2).finished.width).toBe(patchSize(2).finished);
  });

  it('canvas: 3" x 3" damage gives an 8 1/2" cut and a 7" finish', () => {
    expect(patchFor('canvas', 3, 3)).toMatchObject({ cut: { width: 8.5, height: 8.5 }, finished: { width: 7, height: 7 }, overlap: 2 });
  });

  it('clothing: 1" x 1/2" damage gives a 6" x 5 1/2" cut', () => {
    expect(patchFor('clothing', 1, 0.5)).toMatchObject({ cut: { width: 6, height: 5.5 }, finished: { width: 5, height: 4.5 }, overlap: 2 });
  });

  it('cites each fabric and marks the Army overlap as worked out', () => {
    expect(PATCH_RULES.nylon.cites).toEqual([{ source: 'faa', page: '7-18' }]);
    expect(PATCH_RULES.canvas.cites.map((c) => c.page)).toEqual(['9-2', '9-3']);
    expect(PATCH_RULES.clothing.cites).toEqual([{ source: 'tm-4-42-21', page: '4-5' }]);
    const table = TOPIC_BY_ID.get('patching')!.tables![0];
    expect(table.rows[0]).toEqual(['Nylon ripstop', '2 1/2"', '1/2"', '2"', 'Not stated']);
    expect(table.rows[1]).toEqual(['Canvas', '2 3/4"', '3/4"', '2" (worked out: cut minus turn under)', '1/8"']);
    expect(table.rows[2]).toEqual(['Clothing', '2 1/2"', '1/2"', '2" (worked out: cut minus turn under)', '1/16"']);
    expect(TOPIC_BY_ID.get('patching')!.gaps!.join(' ')).toMatch(/Coated and laminated fabrics are not covered/);
  });

  it('writes inches the way the manuals do', () => {
    expect([2.5, 0.75, 2, 0.0625, 1.5].map(inchFraction)).toEqual(['2 1/2"', '3/4"', '2"', '1/16"', '1 1/2"']);
  });
});

describe('thread tension', () => {
  const section = { top: 40, bottom: 80, left: 0, right: 100, holes: [20, 50, 80] };
  const byId = Object.fromEntries(TENSION_CASES.map((c) => [c.id, c]));

  it('has the three cases of the Navy table', () => {
    expect(TENSION_CASES.map((c) => [c.see, c.cause, c.fix])).toEqual([
      ['Threads lock in the middle of the fabric', 'Balanced', 'Leave it'],
      ['Needle thread lies straight along the top, with small loops showing there', 'Needle tension too tight, or bobbin too loose', 'Loosen needle tension first'],
      ['Bobbin thread lies straight along the underside', 'Bobbin tension too tight, or needle too loose', 'Tighten needle tension first'],
    ]);
    const t = TOPIC_BY_ID.get('thread-tension')!;
    expect(t.tables![0].rows).toEqual(TENSION_CASES.map((c) => [c.see, c.cause, c.fix]));
    expect(t.tables![0]).toMatchObject({ source: 'navy-pr-3-2', page: '174' });
  });

  it('balanced: the threads pass through each other inside the fabric', () => {
    const t = threadPaths(byId.balanced.lock, section);
    expect(t.needleReach).toBeGreaterThan(t.bobbinReach);
    for (const y of [t.needleReach, t.bobbinReach]) { expect(y).toBeGreaterThan(section.top); expect(y).toBeLessThan(section.bottom); }
    expect((t.needleReach + t.bobbinReach) / 2).toBe(60);
  });

  it('needle too tight: needle thread straight on top, bobbin loops showing above it', () => {
    const t = threadPaths(byId['needle-tight'].lock, section);
    expect(t.needleReach).toBe(t.needleRun);
    expect(t.needle).toBe('M 0 37 L 100 37');
    expect(t.bobbinReach).toBeLessThan(t.needleRun);
    expect(t.bobbinReach).toBeLessThan(section.top);
  });

  it('bobbin too tight: bobbin thread straight underneath, needle loops pulled below it', () => {
    const t = threadPaths(byId['bobbin-tight'].lock, section);
    expect(t.bobbinReach).toBe(t.bobbinRun);
    expect(t.bobbin).toBe('M 0 83 L 100 83');
    expect(t.needleReach).toBeGreaterThan(t.bobbinRun);
    expect(t.needleReach).toBeGreaterThan(section.bottom);
  });

  it('is found by the words people search for, and links both ways with the trouble chart', () => {
    for (const q of ['loops', 'tension', 'bird nest']) expect(searchTopics(q).map((x) => x.id), q).toContain('thread-tension');
    expect(TOPIC_BY_ID.get('thread-tension')!.related).toContain('troubleshooting');
    expect(TOPIC_BY_ID.get('troubleshooting')!.related).toContain('thread-tension');
    const t = TOPIC_BY_ID.get('thread-tension')!;
    // "bird nest" is a search word of ours, never shown as the manual's term.
    const shown = [t.title, t.summary, ...t.points.map((p) => p.text), ...(t.gaps ?? []), ...t.tables!.flatMap((x) => x.rows.flat())].join(' ');
    expect(shown).not.toMatch(/bird/i);
    expect(t.gaps!.join(' ')).toMatch(/tension as a number/);
  });

  it('thread and needles shows both the Navy pairing and the FAA minimum', () => {
    const t = TOPIC_BY_ID.get('thread-needle')!;
    const navy = t.points.find((p) => p.source === 'navy-pr-3-2')!;
    expect(navy.page).toBe('172');
    expect(navy.text).toMatch(/size 21 or 22/);
    expect(navy.text).toMatch(/at least size 18/);
    expect(t.points.some((p) => !p.source && /at least a size 18/.test(p.text))).toBe(true);
  });
});
