import { describe, it, expect } from 'vitest';
import {
  buildRemovableLid, removableLidGeometry, removableLidBom, removableLidAnchors, LID_PIECE_ID, LID_ROOT_HOOK_ID, LID_ROOT_LOOP_ID,
  LID_FRONT_HOOK_ID, LID_FRONT_LOOP_ID, LID_BUNGEE_ID, LID_BUNGEE_TAB_ID, LID_STEP_ROOT_LOOP, LID_STEP_MAKE, LID_STEP_FRONT,
  LID_STEP_FIT, DEFAULT_LID_FRONT_HOOK_MM, DEFAULT_LID_FRONT_LOOP_MM, DEFAULT_LID_PULL_TAB_MM,
} from '../components/removableLid.js';
import type { RemovableLidParams } from '../components/removableLid.js';
import type { Piece } from '../../pattern-engine/graph/Piece.js';

const IN = 25.4;
const mm = (inches: number) => inches * IN;

/** Fixture A: .308 card, one deep, two cells, PALS (hand-computed from the design). */
const A: RemovableLidParams = {
  finishedWidth: mm(9), hem: mm(1), depth: mm(1.35), down: mm(2.0125), reach: mm(2.5), pullChannelDepth: mm(1.5),
  rootHook: 76.2, rootTravel: 76.2, nominalRise: mm(2.0125), columns: 2, columnPitch: mm(4.5), frontClosure: 'velcro',
};
/** Fixture C: tall custom magazine, one cell: the magazine stands higher than the travel. */
const C: RemovableLidParams = {
  finishedWidth: mm(2.75), hem: mm(1), depth: mm(1.15), down: mm(3.5), reach: mm(2.5), pullChannelDepth: mm(1.5),
  rootHook: 76.2, rootTravel: 76.2, nominalRise: mm(3.5), columns: 1, columnPitch: mm(2.75), frontClosure: 'velcro', contents: 'magazine',
};
/** Fixture D: two deep, two cells. */
const D: RemovableLidParams = {
  finishedWidth: mm(6.8), hem: mm(1), depth: mm(2.325), down: mm(2.0125), reach: mm(2.5), pullChannelDepth: mm(1.5),
  rootHook: 76.2, rootTravel: 76.2, nominalRise: mm(2.0125), columns: 2, columnPitch: mm(3.4), frontClosure: 'velcro',
};

const byId = (pieces: Piece[], id: string) => pieces.find((p) => p.id === id)!;
const pathOf = (piece: Piece, id: string) => piece.paths.find((p) => p.id === id);
const yOf = (piece: Piece, id: string) => pathOf(piece, id)!.edges[0].start.y;
const size = (p: Piece) => { const e = p.paths[0].edges; return [e[1].end.x - e[0].start.x, e[1].end.y - e[1].start.y]; };
const box = (path: { edges: { start: { x: number; y: number }; end: { x: number; y: number } }[] }) => {
  const xs = path.edges.flatMap((e) => [e.start.x, e.end.x]);
  const ys = path.edges.flatMap((e) => [e.start.y, e.end.y]);
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
};

describe('removableLidGeometry', () => {
  it('A: the back rises 6", the lid is 10.3625" long and nothing is clamped', () => {
    const g = removableLidGeometry(A);
    expect(g.backRise).toBeCloseTo(mm(6), 6);
    expect(g.loopField).toBeCloseTo(mm(6), 6);
    expect(g.over).toBeCloseTo(mm(7.3625), 6); // 1.35 + 2.0125 + 2.5 + 1.5
    expect(g.lidLength).toBeCloseTo(mm(10.3625), 6);
    expect(g.cutW).toBeCloseTo(279.4, 6); // 9 + 2 = 11"
    expect(g.cutH).toBeCloseTo(314.0075, 4); // 10.3625 + 2 = 12.3625"
    expect(g.rootWidth).toBeCloseTo(228.6, 6); // the finished width, 9"
    expect(g.frontPatchWidth).toBeCloseTo(76.2, 6);
    expect(g.travelUp).toBeCloseTo(mm(0.9875), 6);
    expect(g.travelDown).toBeCloseTo(mm(2.0125), 6);
    expect(g.proud).toBe(false);
  });
  it('C: a 3.5" magazine over 3" of travel is proud, the root strip spans the lid and the front patch stays 1/2" inside the pitch', () => {
    const g = removableLidGeometry(C);
    expect(g.over).toBeCloseTo(mm(8.65), 6);
    expect(g.cutW).toBeCloseTo(120.65, 6);
    expect(g.cutH).toBeCloseTo(346.71, 4); // 3 + 8.65 + 2 = 13.65"
    expect(g.rootWidth).toBeCloseTo(69.85, 6);
    expect(g.frontPatchWidth).toBeCloseTo(57.15, 6); // min(3, 2.75 - 0.5)
    expect(g.travelUp).toBe(0);
    expect(g.travelDown).toBeCloseTo(76.2, 6); // min(3.5, 3)
    expect(g.proud).toBe(true);
  });
  it('C: more travel grows the field, not the lid; a shorter hook shortens both', () => {
    const t = removableLidGeometry({ ...C, rootTravel: mm(4) });
    expect(t.backRise).toBeCloseTo(mm(7), 6);
    expect(t.loopField).toBeCloseTo(mm(7), 6);
    expect(t.cutH).toBeCloseTo(346.71, 4);
    expect(t.proud).toBe(false);
    expect(t.travelUp).toBeCloseTo(mm(0.5), 6); // 4 - 3.5
    expect(t.travelDown).toBeCloseTo(mm(3.5), 6);
    const h = removableLidGeometry({ ...C, rootHook: mm(2) });
    expect(h.backRise).toBeCloseTo(mm(5), 6);
    expect(h.lidLength).toBeCloseTo(mm(10.65), 6);
    expect(h.cutH).toBeCloseTo(321.31, 4); // 12.65"
    expect(h.rootWidth).toBeCloseTo(69.85, 6);
    expect(h.frontPatchWidth).toBeCloseTo(57.15, 6); // no longer follows the root hook
  });
  it('D: two deep, the front patch is held to the 3.4" pitch less 1/2"', () => {
    const g = removableLidGeometry(D);
    expect(g.over).toBeCloseTo(mm(8.3375), 6);
    expect(g.lidLength).toBeCloseTo(mm(11.3375), 6);
    expect(g.cutW).toBeCloseTo(223.52, 6); // 6.8 + 2 = 8.8"
    expect(g.cutH).toBeCloseTo(338.7725, 4);
    expect(g.rootWidth).toBeCloseTo(172.72, 6); // 6.8"
    expect(g.frontPatchWidth).toBeCloseTo(73.66, 6); // 2.9"
  });
  it('props: the slide stays inside the travel and the back rise is always hook + travel', () => {
    for (let hookIn = 1; hookIn <= 6; hookIn++) {
      for (let travelIn = 0; travelIn <= 6; travelIn++) {
        for (let riseIn = 0; riseIn <= 8; riseIn += 0.5) {
          const g = removableLidGeometry({ ...A, rootHook: mm(hookIn), rootTravel: mm(travelIn), nominalRise: mm(riseIn) });
          const ctx = `hook ${hookIn} travel ${travelIn} rise ${riseIn}`;
          expect(g.backRise, ctx).toBeCloseTo(mm(hookIn + travelIn), 9);
          expect(g.loopField, ctx).toBeCloseTo(g.backRise, 9);
          expect(g.travelUp, ctx).toBeGreaterThanOrEqual(0);
          expect(g.travelDown, ctx).toBeGreaterThanOrEqual(0);
          expect(g.travelUp, ctx).toBeLessThanOrEqual(mm(travelIn) + 1e-9);
          expect(g.travelDown, ctx).toBeLessThanOrEqual(mm(travelIn) + 1e-9);
          expect(g.proud, ctx).toBe(riseIn > travelIn);
        }
      }
    }
  });
});

describe('buildRemovableLid pieces', () => {
  const r = buildRemovableLid(A);
  const lid = byId(r.pieces, LID_PIECE_ID);

  it('A: ONE lid across all cells, fold lines where the design puts them (y = 0 is the root end)', () => {
    expect(lid.name).toBe('Removable lid');
    expect(lid.quantity).toBe(1);
    expect(yOf(lid, 'hem-top')).toBeCloseTo(25.4, 6);
    expect(yOf(lid, 'lid-fold')).toBeCloseTo(101.6, 4);
    expect(yOf(lid, 'lid-crease-front')).toBeCloseTo(135.89, 4); // 5.35"
    expect(yOf(lid, 'pull-channel-fold')).toBeCloseTo(250.5075, 4); // 9.8625"
    expect(yOf(lid, 'hem-bottom')).toBeCloseTo(288.6075, 4); // 11.3625"
    expect(pathOf(lid, 'lid-fold')!.label).toBe('Lid root bend (90°): the root above lies up the back wall');
    expect(pathOf(lid, 'lid-crease-front')!.label).toContain('(-90°)');
    expect(pathOf(lid, 'lid-crease-top')).toBeUndefined();
    expect(size(lid)[0]).toBeCloseTo(279.4, 4);
    expect(size(lid)[1]).toBeCloseTo(314.0075, 4);
  });
  it('A: ONE hook mark on the underside of the root end, hem fold to hem fold', () => {
    const marks = lid.paths.filter((p) => p.id.startsWith('root-hook'));
    expect(marks.map((m) => m.id)).toEqual(['root-hook']);
    expect(marks[0].label).toBe('Hook strip, underside');
    const b1 = box(marks[0]);
    expect([b1.x0, b1.x1, b1.y0, b1.y1].map((v) => +v.toFixed(4))).toEqual([25.4, 254, 25.4, 101.6]);
    expect(marks.every((m) => m.edges.every((e) => e.role === 'notch'))).toBe(true);
  });
  it('A: a front hook outline per column under the lid tip, above the pull channel fold', () => {
    const marks = lid.paths.filter((p) => p.id.startsWith('front-hook'));
    expect(marks.map((m) => m.id)).toEqual(['front-hook-1', 'front-hook-2']);
    expect(marks[0].label).toBe('Front hook, underside');
    const b = box(marks[0]);
    expect(b.y0).toBeCloseTo(174.3075, 4);
    expect(b.y1).toBeCloseTo(250.5075, 4);
    expect((b.x0 + b.x1) / 2).toBeCloseTo(82.55, 4);
    expect((box(marks[1]).x0 + box(marks[1]).x1) / 2).toBeCloseTo(196.85, 4);
  });
  it('every cut edge has seam allowance 0 and the hem lines are fold edges', () => {
    const cutEdges = lid.paths.flatMap((p) => p.edges).filter((e) => e.role === 'cut');
    expect(cutEdges).toHaveLength(4);
    for (const e of cutEdges) expect(lid.seamAllowances![e.id]).toBe(0);
    for (const id of ['hem-top', 'hem-bottom', 'hem-left', 'hem-right']) {
      expect(pathOf(lid, id)!.edges.every((e) => e.role === 'fold')).toBe(true);
    }
  });
  it('A: root and front Velcro pieces, no cord', () => {
    expect(r.pieces.map((p) => p.id)).toEqual([LID_PIECE_ID, LID_ROOT_HOOK_ID, LID_ROOT_LOOP_ID, LID_FRONT_HOOK_ID, LID_FRONT_LOOP_ID]);
    const expected: [string, string, number, number][] = [
      [LID_ROOT_HOOK_ID, 'velcro-hook', 228.6, 76.2],
      [LID_ROOT_LOOP_ID, 'velcro-loop', 228.6, 152.4],
      [LID_FRONT_HOOK_ID, 'velcro-hook', 76.2, 76.2],
      [LID_FRONT_LOOP_ID, 'velcro-loop', 76.2, 152.4], // default front loop = hook + travel
    ];
    for (const [id, material, w, h] of expected) {
      const p = byId(r.pieces, id);
      expect([p.quantity, p.materialId], id).toEqual([id.startsWith('lid-root') ? 1 : 2, material]);
      expect(size(p)[0], id).toBeCloseTo(w, 6);
      expect(size(p)[1], id).toBeCloseTo(h, 6);
    }
    expect(byId(r.pieces, LID_ROOT_HOOK_ID).name).toBe('Lid root hook strip');
    expect(byId(r.pieces, LID_ROOT_LOOP_ID).name).toBe('Lid root loop field (raised back, above the cells)');
    expect(byId(r.pieces, LID_FRONT_HOOK_ID).name).toBe('Lid front hook (under the lid tip)');
    expect(byId(r.pieces, LID_FRONT_LOOP_ID).name).toBe('Lid front loop field (pouch front)');
  });
  it('the front strip lengths come from the params', () => {
    const q = buildRemovableLid({ ...A, frontHookLength: mm(2), frontLoopLength: mm(5) });
    expect(size(byId(q.pieces, LID_FRONT_HOOK_ID))[1]).toBeCloseTo(50.8, 6);
    expect(size(byId(q.pieces, LID_FRONT_LOOP_ID))[1]).toBeCloseTo(127, 6);
    // The pouch front caps the loop field; the default follows the travel.
    expect(size(byId(buildRemovableLid({ ...A, frontFaceHeight: mm(3.7375) }).pieces, LID_FRONT_LOOP_ID))[1]).toBeCloseTo(94.9325, 6);
    expect(size(byId(buildRemovableLid({ ...A, frontFaceHeight: mm(9) }).pieces, LID_FRONT_LOOP_ID))[1]).toBeCloseTo(152.4, 6);
    expect(size(byId(buildRemovableLid({ ...A, frontFaceHeight: mm(9), frontLoopLength: mm(4) }).pieces, LID_FRONT_LOOP_ID))[1]).toBeCloseTo(101.6, 6);
    expect(DEFAULT_LID_FRONT_HOOK_MM).toBe(76.2);
    expect(DEFAULT_LID_FRONT_LOOP_MM).toBe(101.6);
  });
});

describe('steps', () => {
  const r = buildRemovableLid({ ...A, contents: 'magazine' });
  const body = (id: string) => r.steps.find((s) => s.id === id)!.body;
  it('four Closure steps in build order, dependsOn left to the caller', () => {
    expect(r.steps.map((s) => s.id)).toEqual([LID_STEP_ROOT_LOOP, LID_STEP_MAKE, LID_STEP_FRONT, LID_STEP_FIT]);
    expect(r.steps.every((s) => s.group === 'Closure')).toBe(true);
    expect(r.steps.every((s) => s.dependsOn.length === 0)).toBe(true);
  });
  it('root loop step: on the raised back, above the cells, no interior loop sentence', () => {
    expect(body(LID_STEP_ROOT_LOOP)).toBe(
      'Sew the 9" × 6" loop field across the inside of the raised back, hem fold to hem fold, from the top line of the pockets 6" up. ' +
      'It sits above the magazine pockets; sew it while the back is still flat.',
    );
    // The caller names the line and the contents in its own words.
    const named = buildRemovableLid({ ...A, contents: 'magazine', topLineName: 'rear pouch mouth line' });
    expect(named.steps.find((s) => s.id === LID_STEP_ROOT_LOOP)!.body).toContain('from the rear pouch mouth line 6" up.');
    expect(named.bom.find((b) => b.id === LID_ROOT_LOOP_ID)!.notes).toContain('from the rear pouch mouth line up');
    expect(body(LID_STEP_ROOT_LOOP)).not.toContain('interior loop strips');
  });
  it('make step: underside of the root, front hook per column, pull channel', () => {
    const b = body(LID_STEP_MAKE);
    expect(b).toContain('Cut the lid 279.4 mm (11") × 314 mm (12.36")');
    expect(b).toContain('sew the 9" × 3" hook strip across the UNDERSIDE of the root end at the mark: that face lies against the raised back, not the magazine');
    expect(b).toContain('Sew one front hook strip per column under the lid tip at its marks.');
    expect(b).toContain('Fold the tip back 1.5" onto the TOP face and stitch across to make the pull channel (folded under, it would cover the front hook).');
    expect(b).not.toContain('Make 2');
    expect(r.steps.find((s) => s.id === LID_STEP_MAKE)!.refsPieces).toEqual([LID_PIECE_ID, LID_ROOT_HOOK_ID, LID_FRONT_HOOK_ID]);
    expect(r.steps.find((s) => s.id === LID_STEP_FRONT)!.refsPieces).toEqual([LID_FRONT_LOOP_ID]);
  });
  it('front and fit steps', () => {
    // Default front loop is hook + travel = 6", capped by the pouch front when the caller passes one.
    expect(body(LID_STEP_FRONT)).toBe('Sew one 3" × 6" loop field per column on the pouch front, centred on the column, its top edge at the mouth.');
    expect(body(LID_STEP_FIT)).toContain(
      "Lay the lid's root up the raised back, hook to loop, with the bend at the top of the magazine; bring the lid over the top and close the front. " +
      'It slides 0.99" up and 2.01" down from there on the 6" field.',
    );
    expect(body(LID_STEP_FIT)).toContain('The lid tip moves with the root, so the front loop field is longer than its hook by the travel it can follow (3").');
    expect(body(LID_STEP_FIT)).not.toContain('separate');
    expect(body(LID_STEP_FIT)).not.toMatch(/sew/i);
  });
});

describe('warnings', () => {
  it('A: one mock-derived warning, nothing about cutting down, no proud warning', () => {
    const w = buildRemovableLid({ ...A, contents: 'magazine' }).warnings;
    expect(w).toHaveLength(1);
    expect(w[0]).toBe(
      '[mock-derived] Removable lid: the lid length ' +
      '(3" root + 1.35" across + 2.01" down + 2.5" reach + 1.5" pull channel) is arithmetic, not from a sewn sample. Mock the lid over loaded magazines before cutting.',
    );
    expect(w.some((x) => x.includes('cut to'))).toBe(false);
  });
  it('the front patch clause appears only when the patch is narrowed below the hook', () => {
    const w = buildRemovableLid({ ...A, columnPitch: mm(3), contents: 'magazine' }).warnings[0];
    expect(w).toContain('is arithmetic, not from a sewn sample, and the front patch is narrowed to 2.5" to clear the column. Mock the lid');
    expect(w).not.toContain('are arithmetic');
  });
  it('a cord front has no front patch clause', () => {
    const w = buildRemovableLid({ ...A, frontClosure: 'bungee', contents: 'magazine' }).warnings;
    expect(w.filter((x) => x.startsWith('[mock-derived] Removable lid: the lid length ('))).toHaveLength(1);
    expect(w.some((x) => x.includes('front patch'))).toBe(false);
  });
  it('C: the proud warning names the rise, the travel and the overhang', () => {
    const w = buildRemovableLid(C).warnings;
    expect(w.filter((x) => x.startsWith('[mock-derived] Removable lid:'))).toHaveLength(1);
    expect(w).toContain(
      'The magazine stands 3.5" above the cell tops, more than the 3" of lid travel: the lid root overhangs the top of the back by 0.5". Raise the travel or the coverage.',
    );
    expect(buildRemovableLid({ ...C, rootTravel: mm(4) }).warnings.some((x) => x.includes('stands'))).toBe(false);
  });
  it('a pouch too narrow for a patch warns with the number and still draws', () => {
    const narrow = buildRemovableLid({ ...A, columnPitch: mm(0.9) });
    expect(narrow.warnings.some((x) => x.includes('too small for a removable lid') && x.includes('0.4"'))).toBe(true);
    expect(narrow.pieces.length).toBeGreaterThan(0);
    expect(buildRemovableLid({ ...A, columnPitch: mm(2.5) }).warnings.some((x) => x.includes('too small'))).toBe(false);
  });
});

describe('bungee front and BOM', () => {
  const B: RemovableLidParams = { ...A, frontClosure: 'bungee', pullChannelDepth: 0 };
  const r = buildRemovableLid({ ...B, contents: 'magazine' });
  it('cord and tab per column instead of the front Velcro, no pull channel', () => {
    expect(r.pieces.map((p) => p.id)).toEqual([LID_PIECE_ID, LID_ROOT_HOOK_ID, LID_ROOT_LOOP_ID, LID_BUNGEE_ID, LID_BUNGEE_TAB_ID]);
    const cord = byId(r.pieces, LID_BUNGEE_ID);
    const tab = byId(r.pieces, LID_BUNGEE_TAB_ID);
    expect([cord.quantity, cord.materialId, cord.name]).toEqual([2, 'elastic-4', 'Lid shock cord']);
    expect([tab.quantity, tab.materialId, tab.name]).toEqual([2, 'webbing-25', 'Lid cord tab (1" webbing)']);
    expect(size(cord)[0]).toBeCloseTo(4, 6);
    expect(size(cord)[1]).toBeCloseTo(203.2, 6);
    expect(size(tab)[0]).toBeCloseTo(25.4, 6);
    expect(size(tab)[1]).toBeCloseTo(DEFAULT_LID_PULL_TAB_MM, 6);
    const lid = byId(r.pieces, LID_PIECE_ID);
    expect(pathOf(lid, 'pull-channel-fold')).toBeUndefined();
    expect(lid.paths.some((p) => p.id.startsWith('front-hook'))).toBe(false);
    expect(r.geometry.cutH).toBeCloseTo(275.9075, 4); // 8.8625 + 2 = 10.8625"
  });
  it('mock-derived warning names the cord, the tab and the front anchor', () => {
    expect(r.warnings).toContain(
      '[mock-derived] Lid shock cord closure (one 8" cord loop per column on the pouch front, hooked over a 3.5" webbing stub on the lid tip, anchored 1.5" below the lid tip) is not in any source: lace a mock and cut to fit.',
    );
    expect(r.warnings[0]).not.toContain('pull channel');
  });
  it('steps: tab sentence, cord anchor, cord through the tab', () => {
    const body = (id: string) => r.steps.find((s) => s.id === id)!.body;
    expect(body(LID_STEP_MAKE)).toContain('Fold one 1" webbing tab per column in half over the lid tip and bartack it close to the edge, so a stub stands proud of the tip.');
    expect(body(LID_STEP_MAKE)).not.toContain('front hook');
    expect(body(LID_STEP_FRONT)).toBe(
      'Bartack both ends of one cord per column side by side on the pouch front, on the column centre 4" below the mouth, 1.5" below where the lid tip lands, so the cord makes a loop. ' +
      'Thread the cord lock onto the loop before the second bartack.',
    );
    expect(body(LID_STEP_FIT)).toContain('To close, stretch each cord loop up over its tab stub and snug the lock; to open, pull the loop off the stub.');
    expect(body(LID_STEP_FIT)).not.toContain('Run each cord through');
    expect(r.steps.find((s) => s.id === LID_STEP_MAKE)!.refsPieces).toEqual([LID_PIECE_ID, LID_ROOT_HOOK_ID, LID_BUNGEE_TAB_ID]);
    expect(r.steps.find((s) => s.id === LID_STEP_FRONT)!.refsPieces).toEqual([LID_BUNGEE_ID]);
  });
  it('BOM rows: Velcro front', () => {
    const rows = removableLidBom(A);
    expect(rows.map((x) => x.id)).toEqual(['lid-root-hook', 'lid-root-loop', 'lid-front-hook', 'lid-front-loop']);
    expect(rows.map((x) => x.quantity)).toEqual([1, 1, 2, 2]);
    expect(rows.every((x) => x.kind === 'material')).toBe(true);
    expect(rows[0].cutWidthMm).toBeCloseTo(228.6, 6);
    expect(rows[1].cutWidthMm).toBeCloseTo(228.6, 6);
    expect(rows[2].cutWidthMm).toBeCloseTo(76.2, 6);
    expect(rows[0].cutLengthMm).toBeCloseTo(76.2, 6);
    expect(rows[1].cutLengthMm).toBeCloseTo(152.4, 6);
    expect(rows[2].cutLengthMm).toBeCloseTo(76.2, 6);
    expect(rows[3].cutLengthMm).toBeCloseTo(152.4, 6);
    expect(rows[0].notes).toContain('underside of the lid root');
    expect(rows[0].notes).toContain('one continuous strip across the lid root');
    expect(rows[1].notes).toContain('raised back');
    expect(rows[1].notes).toContain('one continuous field across the raised back');
    expect(buildRemovableLid(A).bom).toEqual(rows);
  });
  it('BOM rows: cord, tab and cord lock', () => {
    const rows = removableLidBom(B);
    expect(rows.map((x) => x.id)).toEqual(['lid-root-hook', 'lid-root-loop', 'lid-bungee-cord', 'lid-bungee-tab-webbing', 'lid-cord-lock']);
    expect(rows.map((x) => x.quantity)).toEqual([1, 1, 2, 2, 2]);
    expect(rows[4].kind).toBe('hardware');
    expect(rows[2].cutTag).toBe('mock-derived');
    expect(rows[3].cutLengthMm).toBeCloseTo(88.9, 6);
  });
});

describe('the front closure follows the lid travel', () => {
  const face = mm(3.7375);
  it('A: a 3.74" pouch front caps the 6" default loop, the warning and the fit step say how much it follows', () => {
    const r = buildRemovableLid({ ...A, contents: 'magazine', frontFaceHeight: face });
    const g = r.geometry;
    expect(g.frontLoop).toBeCloseTo(94.9325, 6);
    expect(g.frontFollow).toBeCloseTo(18.7325, 6); // 94.9325 - 76.2 = 0.7375"
    expect(size(byId(r.pieces, LID_FRONT_LOOP_ID))[1]).toBeCloseTo(94.9325, 6);
    expect(r.steps.find((s) => s.id === LID_STEP_FRONT)!.body).toBe(
      'Sew one 3" × 3.74" loop field per column on the pouch front, centred on the column, its top edge at the mouth.',
    );
    expect(r.steps.find((s) => s.id === LID_STEP_FIT)!.body).toContain('(0.74")');
    expect(r.warnings).toContain(
      'Front loop field is 3.74" (the pouch front is 3.74" tall): the front closure follows only 0.74" of the lid\'s 3" of travel. A taller pouch (more coverage) follows more.',
    );
    expect(r.bom.find((b) => b.id === LID_FRONT_LOOP_ID)!.cutLengthMm).toBeCloseTo(94.9325, 6);
  });
  it('a tall pouch front follows the whole travel: no warning', () => {
    const r = buildRemovableLid({ ...C, frontFaceHeight: mm(6.5) });
    expect(r.geometry.frontLoop).toBeCloseTo(152.4, 6);
    expect(r.geometry.frontFollow).toBeCloseTo(76.2, 6);
    expect(r.warnings.some((w) => w.includes('follows only'))).toBe(false);
  });
  it('an entered loop shorter than hook + travel follows only part of it', () => {
    const r = buildRemovableLid({ ...C, frontFaceHeight: mm(6.5), frontLoopLength: mm(4) });
    expect(r.geometry.frontLoop).toBeCloseTo(101.6, 6);
    expect(r.warnings.some((w) => w.includes('follows only 1" of the lid\'s 3" of travel'))).toBe(true);
    // a loop entered taller than the pouch front is capped by it
    expect(buildRemovableLid({ ...A, frontFaceHeight: face, frontLoopLength: mm(8) }).geometry.frontLoop).toBeCloseTo(94.9325, 6);
  });
  it('a cord front has no front loop warning', () => {
    expect(buildRemovableLid({ ...A, frontClosure: 'bungee', frontFaceHeight: face }).warnings.some((w) => w.includes('follows only'))).toBe(false);
  });
});

describe('cord anchor below the lid tip, engine level', () => {
  const B: RemovableLidParams = { ...A, frontClosure: 'bungee', pullChannelDepth: 0 };
  it('anchor is 1.5" below the tip, kept 1/2" above the bottom of the front', () => {
    const tall = removableLidGeometry({ ...B, reach: 50.8, frontFaceHeight: 200 });
    expect(tall.cordAnchor).toBeCloseTo(88.9, 9);
    expect(tall.cordDrop).toBeCloseTo(38.1, 9);
    const none = removableLidGeometry({ ...B, reach: 50.8 });
    expect(none.cordAnchor).toBeCloseTo(88.9, 9);
    const short = removableLidGeometry({ ...B, reach: 63.5, frontFaceHeight: 94.9325 });
    expect(short.cordAnchor).toBeCloseTo(82.2325, 9);
    expect(short.cordDrop).toBeCloseTo(18.7325, 9);
  });
  it('step text names the anchor and the drop; the caller names the front', () => {
    const r = buildRemovableLid({ ...B, reach: 50.8, frontFaceHeight: 200, frontName: 'the outer layer of each front pouch' });
    expect(r.steps.find((s) => s.id === LID_STEP_FRONT)!.body).toContain(
      'side by side on the outer layer of each front pouch, on the column centre 3.5" below the mouth, 1.5" below where the lid tip lands, so the cord makes a loop.',
    );
    expect(r.bom.find((b) => b.id === 'lid-bungee-cord')!.notes).toContain('on the outer layer of each front pouch');
    expect(r.warnings.some((w) => w.includes('cord anchor is only'))).toBe(false);
  });
  it('warns when the anchor is under 1/2" below the tip', () => {
    const r = buildRemovableLid({ ...B, reach: 76.2, frontFaceHeight: 94.9325 });
    expect(r.warnings).toContain(
      'The cord anchor is only 0.24" below the lid tip (3.24" below the mouth on a 3.74" pouch front): shorten the closure reach so the loop can pull the lid down.',
    );
  });
});

describe('root hook and top-of-travel warnings, engine level', () => {
  it('a root hook under 3" warns about purchase', () => {
    expect(buildRemovableLid({ ...A, rootHook: mm(2) }).warnings).toContain(
      'Root hook strip 2" is under the 3" of purchase SOE keeps at every lid position (rigs/308-compatibility-synthesis.md).',
    );
    expect(buildRemovableLid(A).warnings.some((w) => w.includes('Root hook strip'))).toBe(false);
  });
  it('the tip must still reach below the mouth at the top of the travel', () => {
    const warn = buildRemovableLid({ ...A, reach: 25.4, rootTravel: 76.2, nominalRise: 25.4 }).warnings;
    expect(warn).toContain(
      'At the top of its travel the lid tip reaches only 0" below the mouth, so the front hook barely lands on its loop: lengthen the closure reach or shorten the travel.',
    );
    expect(buildRemovableLid(A).warnings.some((w) => w.includes('At the top of its travel'))).toBe(false);
    expect(buildRemovableLid({ ...A, frontClosure: 'bungee', reach: 25.4, rootTravel: 76.2, nominalRise: 25.4 }).warnings.some((w) => w.includes('At the top of its travel'))).toBe(false);
  });
});

describe('removableLidAnchors', () => {
  it('A: bend, root hook centre, front hook centre and column centres on the lid', () => {
    const a = removableLidAnchors(A);
    expect(a.bendY).toBeCloseTo(101.6, 9);
    expect(a.rootHookCentreY).toBeCloseTo(63.5, 9);
    expect(a.frontHookCentreY).toBeCloseTo(314.0075 - 25.4 - 38.1 - 38.1, 4);
    expect(a.tipY).toBeUndefined();
    expect(a.columnCentresX).toHaveLength(2);
    expect(a.columnCentresX[0]).toBeCloseTo(25.4 + 57.15, 9);
    expect(a.columnCentresX[1]).toBeCloseTo(25.4 + 171.45, 9);
    expect(a.bendBelowCellTop).toBeCloseTo(mm(2.0125), 9);
  });
  it('a cord front has a tip anchor 12 mm above the tip hem line and no front hook centre', () => {
    const a = removableLidAnchors({ ...A, frontClosure: 'bungee' });
    expect(a.tipY).toBeCloseTo(removableLidGeometry({ ...A, frontClosure: 'bungee' }).cutH - 25.4 - 12, 9);
    expect(a.frontHookCentreY).toBeUndefined();
  });
});

describe('cord closure, engine level', () => {
  it('forces the pull channel to 0 whatever the caller passes', () => {
    const withChannel = { ...A, frontClosure: 'bungee' as const, pullChannelDepth: mm(1.5) };
    const without = { ...A, frontClosure: 'bungee' as const, pullChannelDepth: 0 };
    const a = buildRemovableLid(withChannel);
    const b = buildRemovableLid(without);
    expect(removableLidGeometry(withChannel).over).toBeCloseTo(removableLidGeometry(without).over, 9);
    expect(a.geometry.cutH).toBeCloseTo(b.geometry.cutH, 9);
    expect(pathOf(byId(a.pieces, LID_PIECE_ID), 'pull-channel-fold')).toBeUndefined();
    expect(a.warnings[0]).not.toContain('pull channel');
    expect(a.steps.map((s) => s.body)).toEqual(b.steps.map((s) => s.body));
    // a Velcro front keeps its channel
    expect(removableLidGeometry(A).over).toBeGreaterThan(removableLidGeometry({ ...A, pullChannelDepth: 0 }).over);
  });
  it('cord texts: stub on the tip, a loop on the front, nothing threaded through the tab', () => {
    const r = buildRemovableLid({ ...A, frontClosure: 'bungee', pullChannelDepth: 0 });
    const rows = removableLidBom({ ...A, frontClosure: 'bungee', pullChannelDepth: 0 });
    expect(rows.find((x) => x.type === 'cord')!.notes).toContain('loop');
    expect(rows.find((x) => x.type === 'webbing')!.notes).toContain('stub');
    expect(r.steps.some((s) => /channel for the cord|through its lid tab/.test(s.body))).toBe(false);
  });
});

describe('props: geometry across hook 1..6 and travel 0..6', () => {
  it('back rise, loop field, slide limits and the front loop', () => {
    for (let hookIn = 1; hookIn <= 6; hookIn++) {
      for (let travelIn = 0; travelIn <= 6; travelIn++) {
        const ctx = `hook ${hookIn} travel ${travelIn}`;
        const base = { ...A, rootHook: mm(hookIn), rootTravel: mm(travelIn), frontFaceHeight: mm(5), frontHookLength: mm(2) };
        const g = removableLidGeometry(base);
        expect(g.backRise, ctx).toBeCloseTo(mm(hookIn + travelIn), 9);
        expect(g.loopField, ctx).toBeCloseTo(g.backRise, 9);
        expect(g.travelUp, ctx).toBeGreaterThanOrEqual(0);
        expect(g.travelDown, ctx).toBeLessThanOrEqual(base.nominalRise + 1e-9);
        expect(g.travelUp + g.travelDown, ctx).toBeLessThanOrEqual(base.rootTravel + 1e-9);
        expect(g.frontLoop, ctx).toBeLessThanOrEqual(base.frontFaceHeight + 1e-9);
        if (g.frontLoop - base.frontHookLength > 0) expect(g.frontFollow, ctx).toBeCloseTo(g.frontLoop - base.frontHookLength, 9);
        else expect(g.frontFollow, ctx).toBe(0);
      }
    }
  });
});
