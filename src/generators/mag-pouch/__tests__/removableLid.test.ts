import { describe, it, expect } from 'vitest';
import { buildPattern } from '../buildPattern.js';
import { validateInputs } from '../inputs.js';
import type { MagPouchInputs } from '../types.js';
import type { Piece } from '../../../lib/pattern-engine/graph/Piece.js';

/** Fixture A: .308 card, one deep (PMAG .308 is 5.75" with a 3.7375" pouch and 2.0125" exposed), removable lid; the numbers below are hand-computed from the design. */
const A: MagPouchInputs = {
  magazine: { mode: 'predefined', presetId: 'pmag_308_20', units: 'in' },
  construction: 'pleated_card',
  cell_count: 2,
  exposed_percentage: 0.65,
  retention: 'flap_velcro',
  attachment: 'pals',
  drainage: 'open_corner',
  seamAllowance: 0.375,
  lid_style: 'removable',
};
const B: MagPouchInputs = { ...A, lid_front_closure: 'bungee' };
const C: MagPouchInputs = {
  ...A,
  magazine: { mode: 'custom', width: 2.5, thickness: 0.9, height: 10, units: 'in' },
  attachment: 'velcro_panel',
  cell_count: 1,
};
const D: MagPouchInputs = { ...A, cells_deep: 2 };

const piece = (pieces: Piece[], id: string) => pieces.find((p) => p.id === id);
const need = (pieces: Piece[], id: string): Piece => {
  const p = piece(pieces, id);
  if (!p) throw new Error(`no piece ${id}`);
  return p;
};
const cut = (p: Piece) => {
  const xs = p.paths[0].edges.flatMap((e) => [e.start.x, e.end.x]);
  const ys = p.paths[0].edges.flatMap((e) => [e.start.y, e.end.y]);
  return { w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
};
const lineY = (p: Piece, id: string) => p.paths.find((x) => x.id === id)!.edges[0].start.y;
const hasPath = (p: Piece, re: RegExp) => p.paths.some((x) => re.test(x.id));
const box = (path: { edges: { start: { x: number; y: number }; end: { x: number; y: number } }[] }) => {
  const xs = path.edges.flatMap((e) => [e.start.x, e.end.x]);
  const ys = path.edges.flatMap((e) => [e.start.y, e.end.y]);
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
};
const stepIds = (r: ReturnType<typeof buildPattern>) => r.steps.map((s) => s.id);
const noVelcroPieces = (pieces: Piece[]) => !pieces.some((p) => p.id === 'velcro-hook' || p.id === 'velcro-loop');
/** Every dependency names a step that exists and comes earlier. */
function expectOrdered(r: ReturnType<typeof buildPattern>) {
  const ids = stepIds(r);
  r.steps.forEach((s, i) => {
    for (const d of s.dependsOn) {
      expect(ids.indexOf(d), `${s.id} -> ${d}`).toBeGreaterThanOrEqual(0);
      expect(ids.indexOf(d), `${s.id} after ${d}`).toBeLessThan(i);
    }
  });
}

describe('A: one deep .308 card, removable lid, Velcro front', () => {
  const r = buildPattern(A);
  const pieces = r.pattern.pieces;

  it('lid length is root hook + across + down + reach + pull channel; an entered flap_length is ignored', () => {
    expect(r.derived.flapLengthIn).toBeCloseTo(10.3625, 6); // 3 + 1.35 + 2.0125 + 2.5 + 1.5
    expect(buildPattern({ ...A, flap_length: 20 }).derived.flapLengthIn).toBeCloseTo(10.3625, 6);
    expect(buildPattern({ ...A, lid_style: undefined }).derived.flapLengthIn).toBeCloseTo(9.375, 6);
  });
  it('the back stands 6" above the cell tops, with a cell-top line and no lid lines', () => {
    const back = need(pieces, 'back');
    expect(back.name).toBe('Back panel');
    expect(cut(back).w).toBeCloseTo(279.4, 4);
    expect(cut(back).h).toBeCloseTo(298.1325, 4); // 3.7375 + 6 + 2 = 11.7375"
    expect(lineY(back, 'cell-top')).toBeCloseTo(177.8, 4);
    expect(back.paths.find((p) => p.id === 'cell-top')!.label).toBe('Cell tops (mouth line)');
    expect(back.paths.some((p) => p.id.startsWith('lid-') || p.id.startsWith('pull-channel'))).toBe(false);
    // The divisions run over the card region only, below the cell-top line.
    const d = back.paths.find((p) => p.id === 'division-1')!.edges[0];
    expect(d.start.y).toBeCloseTo(177.8, 4);
    expect(d.end.y).toBeCloseTo(177.8 + 94.9325, 4);
  });
  it('ONE lid across both cells: cut size and fold lines', () => {
    const lid = need(pieces, 'lid');
    expect(lid.quantity).toBe(1);
    const c = cut(lid);
    expect(c.w).toBeCloseTo(279.4, 4);
    expect(c.h).toBeCloseTo(314.0075, 4);
    expect(lineY(lid, 'hem-top')).toBeCloseTo(25.4, 4);
    expect(lineY(lid, 'lid-fold')).toBeCloseTo(101.6, 4);
    expect(lineY(lid, 'lid-crease-front')).toBeCloseTo(135.89, 4);
    expect(lineY(lid, 'pull-channel-fold')).toBeCloseTo(250.5075, 4);
    expect(lineY(lid, 'hem-bottom')).toBeCloseTo(288.6075, 4);
  });
  it('one root hook mark across the lid and a front hook mark per column', () => {
    const lid = need(pieces, 'lid');
    const root = lid.paths.filter((p) => p.id.startsWith('root-hook'));
    expect(root.map((p) => p.id)).toEqual(['root-hook']);
    expect(root[0].label).toBe('Hook strip, underside');
    const b1 = box(root[0]);
    expect([b1.x0, b1.x1, b1.y0, b1.y1].map((v) => +v.toFixed(3))).toEqual([25.4, 254, 25.4, 101.6]);
    const front = lid.paths.filter((p) => p.id.startsWith('front-hook'));
    expect(front.map((p) => p.id)).toEqual(['front-hook-1', 'front-hook-2']);
    expect(box(front[0]).y0).toBeCloseTo(174.3075, 4);
    expect(box(front[0]).y1).toBeCloseTo(250.5075, 4);
  });
  it('pieces: root and front Velcro come from the lid component, none from the generator', () => {
    const want: [string, number, number][] = [
      ['lid-root-hook', 228.6, 76.2],
      ['lid-root-loop', 228.6, 152.4],
      ['lid-front-hook', 76.2, 76.2],
      ['lid-front-loop', 76.2, 94.9325], // the 3.7375" pouch front caps the 6" default (hook + travel)
    ];
    for (const [id, w, h] of want) {
      const p = need(pieces, id);
      expect(p.quantity, id).toBe(id.startsWith('lid-root') ? 1 : 2);
      expect(cut(p).w, id).toBeCloseTo(w, 4);
      expect(cut(p).h, id).toBeCloseTo(h, 4);
    }
    expect(piece(pieces, 'lid-bungee')).toBeUndefined();
    expect(noVelcroPieces(pieces)).toBe(true);
  });
  it('steps', () => {
    const ids = stepIds(r);
    for (const id of ['lid-root-loop', 'lid-front', 'lid-make', 'lid-fit']) expect(ids).toContain(id);
    expect(ids).not.toContain('pc-lid');
    expect(ids).not.toContain('lid-closure');
    expectOrdered(r);
    // The loop fields go on while the card is open: before the face is joined to the back.
    const join = ids.indexOf('pc-join-bottom');
    expect(ids.indexOf('lid-root-loop')).toBeLessThan(join);
    expect(ids.indexOf('lid-front')).toBeLessThan(join);
    expect(r.steps.find((s) => s.id === 'pc-join-bottom')!.dependsOn).toEqual(expect.arrayContaining(['lid-root-loop', 'lid-front']));
    expect(r.steps.find((s) => s.id === 'lid-root-loop')!.dependsOn).toEqual(['pc-hem-back']);
    // The front loop field goes over the face PALS bars (on by default one deep), so the bars come first.
    expect(r.steps.find((s) => s.id === 'lid-front')!.dependsOn).toEqual(['pc-interior-ready', 'face-pals-sew']);
    expect(r.steps.find((s) => s.id === 'lid-make')!.dependsOn).toEqual(['pc-cut']);
    // The fit comes after the pouch is closed, last of the four.
    expect(ids.indexOf('lid-make')).toBeLessThan(ids.indexOf('lid-fit'));
    expect(ids.indexOf('lid-fit')).toBeGreaterThan(ids.indexOf('pc-bottom'));
    expect(ids.indexOf('lid-fit')).toBeGreaterThan(ids.indexOf('lid-front'));
    expect(ids.indexOf('lid-fit')).toBeGreaterThan(ids.indexOf('lid-root-loop'));
    const make = r.steps.find((s) => s.id === 'lid-make')!;
    expect(make.body).toContain('UNDERSIDE');
    expect(make.body).toContain('not the magazine');
    expect(r.steps.find((s) => s.id === 'lid-fit')!.body).toContain('0.99" up and 2.01" down');
    expect(r.steps.find((s) => s.id === 'lid-root-loop')!.body).not.toContain('interior loop strips');
  });
  it('the back steps quote the raised back', () => {
    const cutStep = r.steps.find((s) => s.id === 'pc-cut')!.body;
    expect(cutStep).toContain('279.4 mm (11") × 298.1 mm (11.74")');
    const hem = r.steps.find((s) => s.id === 'pc-hem-back')!.body;
    expect(hem).toContain('Finished back: 228.6 mm (9") × 247.3 mm (9.74")');
    expect(hem).toContain('stands 152.4 mm (6") above the cell tops');
  });
  it('warnings: one mock-derived lid warning, nothing cut down, the magazine is not proud', () => {
    expect(r.warnings.filter((w) => w.startsWith('[mock-derived] Removable lid:'))).toHaveLength(1);
    expect(r.warnings.some((w) => w.includes('cut to'))).toBe(false);
    expect(r.warnings.some((w) => w.includes('stands') && w.includes('above the cell tops'))).toBe(false);
  });
  it('derived', () => {
    expect(r.derived.lidStyle).toBe('removable');
    expect(r.derived.lidFrontClosure).toBe('velcro');
    expect(r.derived.lidBackRiseIn).toBe(6);
    expect(r.derived.lidTravelIn).toBe(3);
    expect(r.derived.lidRootHookIn).toBe(3);
    expect(r.derived.flapLengthIn).toBeCloseTo(10.3625, 6);
  });
  it('the front Velcro follows the lid: capped by the pouch front, warned, named in the fit step', () => {
    expect(r.warnings.some((w) => w.includes('follows only 0.74" of the lid\'s 3" of travel'))).toBe(true);
    expect(r.warnings).toContain(
      'Front loop field is 3.74" (the pouch front is 3.74" tall): the front closure follows only 0.74" of the lid\'s 3" of travel. A taller pouch (more coverage) follows more.',
    );
    expect(r.steps.find((s) => s.id === 'lid-fit')!.body).toContain('0.74"');
    expect(r.steps.find((s) => s.id === 'lid-fit')!.body).not.toContain('separate');
    expect(r.steps.find((s) => s.id === 'lid-front')!.body).toBe(
      'Sew one 3" × 3.74" loop field per column on the outside of the outer half of the face, centred on the column, its top edge at the mouth.',
    );
    expect(r.bom.materials.find((m) => m.id === 'lid-front-loop')!.cutLengthMm).toBeCloseTo(94.9325, 4);
    // An entered loop_length is capped by the pouch front too.
    expect(cut(need(buildPattern({ ...A, loop_length: 4 }).pattern.pieces, 'lid-front-loop')).h).toBeCloseTo(94.9325, 4);
  });
  it('the raised back warns that the magazine is drawn from the front and sides', () => {
    expect(r.warnings).toContain(
      "The raised back stands 3.99\" above the magazine top to carry the lid's loop field: the magazine is drawn from the front and sides, not from behind.",
    );
  });
  it('PALS rows and mount straps use the whole raised back, as the two-deep card does', () => {
    const d = buildPattern(D);
    expect(r.derived.palsRows).toBe(4);
    expect(d.derived.palsRows).toBe(4);
    const strap = (x: ReturnType<typeof buildPattern>) => x.bom.materials.find((m) => m.id === 'mount-strap-webbing')!.cutLengthMm!;
    expect(strap(r)).toBeCloseTo(9.7375 * 25.4 + 50, 4); // 247.3 + 50 = 297.3
    expect(strap(r)).toBeCloseTo(strap(d), 4);
    // A sewn one-deep card keeps the card-height rows (the pins hold the exact output).
    const sewn = buildPattern({ ...A, lid_style: undefined });
    expect(sewn.derived.palsRows).toBeLessThan(4);
    expect(sewn.bom.materials.find((m) => m.id === 'mount-strap-webbing')!.cutLengthMm).toBeCloseTo(3.7375 * 25.4 + 50, 4);
  });
  it('BOM: the component rows, no generator hook or loop, one lid', () => {
    const q = (id: string) => r.bom.materials.find((m) => m.id === id)?.quantity;
    expect(q('lid-root-hook')).toBe(1);
    expect(q('lid-root-loop')).toBe(1);
    expect(q('lid-front-hook')).toBe(2);
    expect(q('lid-front-loop')).toBe(2);
    expect(r.bom.materials.some((m) => m.id === 'velcro-hook' || m.id === 'velcro-loop')).toBe(false);
    expect(r.bom.materials.find((m) => m.id === 'lid-root-hook')!.cutLengthMm).toBeCloseTo(76.2, 6);
    expect(r.bom.materials.find((m) => m.id === 'lid-root-loop')!.cutLengthMm).toBeCloseTo(152.4, 6);
    expect(r.bom.materials.find((m) => m.id === 'lid-root-hook')!.notes).toContain('underside');
    const fabric = r.bom.materials.find((m) => m.id === 'body-fabric')!;
    expect(fabric.notes).toContain('Removable lid 279.4 × 314 mm');
    expect(fabric.notes).not.toContain('Removable lid 279.4 × 314 mm ×');
    expect(fabric.quantity).toBe(3); // back, face and one lid
    expect(r.cutPieces.find((c) => c.id === 'lid')!.quantity).toBe(1);
  });
});

describe('B: removable lid with a shock cord front', () => {
  const r = buildPattern(B);
  const pieces = r.pattern.pieces;
  it('no pull channel, shorter lid', () => {
    expect(r.derived.flapLengthIn).toBeCloseTo(8.8625, 6);
    const lid = need(pieces, 'lid');
    expect(cut(lid).h).toBeCloseTo(275.9075, 4); // 8.8625 + 2 = 10.8625"
    expect(hasPath(lid, /^pull-channel-fold$/)).toBe(false);
    expect(hasPath(lid, /^front-hook/)).toBe(false);
  });
  it('cord pieces, no front Velcro', () => {
    const cord = need(pieces, 'lid-bungee');
    const tab = need(pieces, 'lid-bungee-tab');
    expect(cord.quantity).toBe(2);
    expect(tab.quantity).toBe(2);
    expect(cut(cord).w).toBeCloseTo(4, 4);
    expect(cut(cord).h).toBeCloseTo(203.2, 4);
    expect(cut(tab).w).toBeCloseTo(25.4, 4);
    expect(cut(tab).h).toBeCloseTo(88.9, 4);
    expect(piece(pieces, 'lid-front-hook')).toBeUndefined();
    expect(piece(pieces, 'lid-front-loop')).toBeUndefined();
    expect(noVelcroPieces(pieces)).toBe(true);
    expect(r.bom.materials.some((m) => m.id === 'velcro-hook' || m.id === 'velcro-loop' || m.id === 'lid-front-hook' || m.id === 'lid-front-loop')).toBe(false);
  });
  it('BOM, warnings and steps', () => {
    expect(r.bom.hardware.find((h) => h.id === 'lid-cord-lock')!.quantity).toBe(2);
    expect(r.bom.materials.some((m) => m.id === 'lid-bungee-cord' && m.type === 'cord')).toBe(true);
    expect(r.bom.materials.some((m) => m.id === 'lid-bungee-tab-webbing' && m.type === 'webbing')).toBe(true);
    expect(r.warnings.some((w) => w.startsWith('[mock-derived] Lid shock cord closure (one 8" cord loop per column on the pouch front, hooked over a 3.5" webbing stub on the lid tip, anchored 1.5" below the lid tip)'))).toBe(true);
    // 3.7375" pouch front: anchor min(2.5 + 1.5, 3.7375 - 0.5) = 3.2375" below the mouth, 0.7375" below the lid tip: no "only" warning.
    expect(r.warnings.some((w) => w.includes('cord anchor is only'))).toBe(false);
    // A cord front has no front Velcro, so the pouch-front follow warning stays quiet.
    expect(r.warnings.some((w) => w.includes('follows only'))).toBe(false);
    // Warnings about the front Velcro stay quiet: a 2" hook would otherwise trip them.
    const quiet = buildPattern({ ...B, hook_length: 2, loop_length: 2 });
    expect(quiet.warnings.some((w) => w.includes('purchase') || w.includes('no adjustment') || w.includes('Pull channel'))).toBe(false);
    const ids = stepIds(r);
    expect(ids).not.toContain('lid-closure');
    expect(ids.indexOf('lid-front')).toBeLessThan(ids.indexOf('pc-join-bottom'));
    expect(r.steps.find((s) => s.id === 'lid-front')!.body).toBe(
      'Bartack both ends of one cord per column side by side on the outside of the outer half of the face, on the column centre 3.24" below the mouth, 0.74" below where the lid tip lands, so the cord makes a loop. ' +
      'Thread the cord lock onto the loop before the second bartack.',
    );
    expect(r.steps.find((s) => s.id === 'lid-fit')!.body).toContain('to open, pull the loop off the stub.');
    expect(r.derived.lidFrontClosure).toBe('bungee');
  });
});

describe('B: the cord anchor sits below the lid tip', () => {
  it('a 3" reach leaves only 0.24" below the tip and warns', () => {
    const r = buildPattern({ ...B, closure_overlap: 3 });
    const w = r.warnings.find((x) => x.includes('cord anchor is only'));
    expect(w).toContain('only 0.24" below the lid tip');
    expect(w).toContain('(3.24" below the mouth on a 3.74" pouch front)');
  });
});

describe('A: one deep front closure and the face PALS bars', () => {
  it('warns that the loop field and the face bars share the face, and sews the bars first', () => {
    const r = buildPattern(A);
    expect(r.warnings).toContain(
      'The lid\'s front loop fields (3" × 3.74" per cell) and the face PALS bars share the face: sew the bars first and the loop field over them, or turn the face bars off.',
    );
    expect(r.steps.find((s) => s.id === 'lid-front')!.dependsOn).toContain('face-pals-sew');
  });
  it('no face bars, no warning, no extra dependency', () => {
    const r = buildPattern({ ...A, face_pals: false });
    expect(r.warnings.some((w) => w.includes('share the face'))).toBe(false);
    expect(r.steps.find((s) => s.id === 'lid-front')!.dependsOn).toEqual(['pc-interior-ready']);
  });
  it('a cord front has no loop field to share the face', () => {
    expect(buildPattern(B).warnings.some((w) => w.includes('share the face'))).toBe(false);
  });
  it('a 4" hook does not read the sewn 4" loop default', () => {
    expect(buildPattern({ ...A, hook_length: 4 }).warnings.some((w) => w.includes('has no adjustment'))).toBe(false);
  });
  it('a root hook under 3" warns about purchase', () => {
    expect(buildPattern({ ...A, lid_root_hook: 2 }).warnings).toContain(
      'Root hook strip 2" is under the 3" of purchase SOE keeps at every lid position (rigs/308-compatibility-synthesis.md).',
    );
  });
});

describe('C: tall custom magazine, one cell', () => {
  const r = buildPattern(C);
  const pieces = r.pattern.pieces;
  it('numbers: the magazine stands higher than the travel', () => {
    expect(r.derived.flapLengthIn).toBeCloseTo(11.65, 6); // 3 + 8.65
    expect(r.warnings).toContain(
      'The magazine stands 3.5" above the cell tops, more than the 3" of lid travel: the lid root overhangs the top of the back by 0.5". Raise the travel or the coverage.',
    );
    expect(cut(need(pieces, 'lid')).w).toBeCloseTo(120.65, 4);
    expect(cut(need(pieces, 'lid')).h).toBeCloseTo(346.71, 3); // 13.65"
    expect(need(pieces, 'lid').quantity).toBe(1);
    expect(cut(need(pieces, 'lid-root-loop')).w).toBeCloseTo(69.85, 4); // the lid's finished width, 2.75"
    expect(cut(need(pieces, 'lid-root-hook')).w).toBeCloseTo(69.85, 4);
    expect(cut(need(pieces, 'lid-front-hook')).w).toBeCloseTo(57.15, 4); // front patch 2.25"
    expect(need(pieces, 'lid-root-loop').quantity).toBe(1);
    expect(cut(need(pieces, 'back')).h).toBeCloseTo(368.3, 3); // 6.5 + 6 + 2 = 14.5"
    expect(r.steps.find((s) => s.id === 'lid-fit')!.body).toContain('0" up and 3" down');
  });
  it('the front loop field follows the travel on a tall pouch front', () => {
    // The pouch is 6.5" tall: min(hook + travel = 6", 6.5") = 6" = 152.4 mm, the whole travel, so no warning.
    expect(cut(need(pieces, 'lid-front-loop')).h).toBeCloseTo(152.4, 4);
    expect(r.warnings.some((w) => w.includes('follows only'))).toBe(false);
    expect(r.steps.find((s) => s.id === 'lid-fit')!.body).toContain('(3")');
    const four = buildPattern({ ...C, loop_length: 4 });
    expect(cut(need(four.pattern.pieces, 'lid-front-loop')).h).toBeCloseTo(101.6, 4);
    expect(four.warnings.some((w) => w.includes('follows only 1" of the lid\'s 3" of travel'))).toBe(true);
  });
  it('more travel: a taller back and field, the same lid, no proud warning', () => {
    const t = buildPattern({ ...C, lid_root_travel: 4 });
    expect(cut(need(t.pattern.pieces, 'back')).h).toBeCloseTo(393.7, 3); // 15.5"
    expect(cut(need(t.pattern.pieces, 'lid-root-loop')).w).toBeCloseTo(69.85, 4);
    expect(cut(need(t.pattern.pieces, 'lid-root-loop')).h).toBeCloseTo(177.8, 4);
    expect(cut(need(t.pattern.pieces, 'lid')).h).toBeCloseTo(346.71, 3);
    expect(t.warnings.some((w) => w.includes('stands') && w.includes('above the cell tops'))).toBe(false);
    expect(t.derived.lidBackRiseIn).toBe(7);
  });
  it('a shorter hook: shorter back, lid and patch', () => {
    const h = buildPattern({ ...C, lid_root_hook: 2 });
    expect(h.derived.lidBackRiseIn).toBe(5);
    expect(h.derived.flapLengthIn).toBeCloseTo(10.65, 6);
    expect(cut(need(h.pattern.pieces, 'lid')).h).toBeCloseTo(321.31, 3); // 12.65"
    expect(cut(need(h.pattern.pieces, 'lid-root-hook')).w).toBeCloseTo(69.85, 4);
    expect(cut(need(h.pattern.pieces, 'lid-root-hook')).h).toBeCloseTo(50.8, 4);
    expect(cut(need(h.pattern.pieces, 'lid-root-loop')).h).toBeCloseTo(127, 4);
    expect(cut(need(h.pattern.pieces, 'lid-front-hook')).w).toBeCloseTo(57.15, 4); // no longer follows the root hook
    expect(cut(need(h.pattern.pieces, 'back')).h).toBeCloseTo(13.5 * 25.4, 3);
  });
});

describe('D: two deep, removable lid', () => {
  const r = buildPattern(D);
  const pieces = r.pattern.pieces;
  it('lid and back', () => {
    expect(r.derived.backHeightAbovePouchIn).toBe(6);
    expect(r.derived.flapLengthIn).toBeCloseTo(11.3375, 6); // 3 + 2.325 + 2.0125 + 2.5 + 1.5
    expect(r.derived.lidRootHookIn).toBe(3);
    expect(r.derived.lidTravelIn).toBe(3);
    expect(r.derived.lidBackRiseIn).toBe(6);
    const lid = need(pieces, 'lid');
    expect(lid.quantity).toBe(1);
    expect(cut(lid).w).toBeCloseTo(223.52, 4);
    expect(cut(lid).h).toBeCloseTo(338.7725, 4);
    expect(lineY(lid, 'lid-crease-front')).toBeCloseTo(160.655, 3); // 6.325"
    expect(lineY(lid, 'lid-fold')).toBeCloseTo(101.6, 3);
    const back = need(pieces, 'back');
    expect(back.name).toBe('Back panel (stacked cells)');
    expect(cut(back).w).toBeCloseTo(223.52, 4);
    expect(cut(back).h).toBeCloseTo(298.1325, 4);
    expect(back.paths.some((p) => p.id.startsWith('lid-'))).toBe(false);
    expect(stepIds(r)).not.toContain('sc-lid');
    expect(pieces.some((p) => p.id === 'sc-lid')).toBe(false);
  });
  it('root loop, front Velcro, no generator Velcro', () => {
    const loop = need(pieces, 'lid-root-loop');
    expect(loop.quantity).toBe(1);
    expect(cut(loop).w).toBeCloseTo(172.72, 4); // finished width 6.8"
    expect(cut(loop).h).toBeCloseTo(152.4, 4);
    expect(cut(need(pieces, 'lid-root-hook')).w).toBeCloseTo(172.72, 4);
    expect(need(pieces, 'lid-root-hook').quantity).toBe(1);
    expect(cut(need(pieces, 'lid-front-hook')).w).toBeCloseTo(73.66, 4); // 3.4" cell - 1/2" = 2.9"
    expect(cut(need(pieces, 'lid-front-loop')).w).toBeCloseTo(73.66, 4);
    expect(need(pieces, 'lid-front-hook').quantity).toBe(2);
    expect(need(pieces, 'lid-front-loop').quantity).toBe(2);
    expect(noVelcroPieces(pieces)).toBe(true);
  });
  it('the back height above the pouch: no default warning, entered values at least the rise', () => {
    expect(r.warnings.some((w) => w.includes('Back height above the pouch defaults'))).toBe(false);
    expect(r.warnings.some((w) => w.startsWith('[mock-derived] Lid length'))).toBe(false);
    expect(r.warnings.filter((w) => w.startsWith('[mock-derived] Removable lid:'))).toHaveLength(1);
    const tall = buildPattern({ ...D, back_height_above_pouch: 8 });
    expect(cut(need(tall.pattern.pieces, 'back')).h).toBeCloseTo(348.9325, 3); // 13.7375"
    expect(cut(need(tall.pattern.pieces, 'lid-root-loop')).h).toBeCloseTo(152.4, 4);
    expect(tall.warnings.some((w) => w.includes('Back height above the pouch is set to 8"'))).toBe(true);
    expect(tall.warnings.some((w) => w.includes('too short'))).toBe(false);
    // The raised back: an entered 8" stands 8 - 2.0125 above the rear magazine top.
    expect(tall.warnings).toContain(
      "The raised back stands 5.99\" above the rear magazine top to carry the lid's loop field: the rear magazine is drawn from the front and sides, not from behind.",
    );
    expect(r.warnings).toContain(
      "The raised back stands 3.99\" above the rear magazine top to carry the lid's loop field: the rear magazine is drawn from the front and sides, not from behind.",
    );
    const low = buildPattern({ ...D, back_height_above_pouch: 2 });
    expect(cut(need(low.pattern.pieces, 'back')).h).toBeCloseTo(298.1325, 3);
    expect(low.warnings).toContain(
      'Back height above the pouch is 6" for the removable lid (hook + travel); the entered 2" is too short and is not used.',
    );
    expect(low.warnings.some((w) => w.includes('Back height above the pouch defaults') || w.includes('is set to'))).toBe(false);
  });
  it('the front loop on two deep is capped by the pouch front too', () => {
    expect(cut(need(pieces, 'lid-front-loop')).h).toBeCloseTo(94.9325, 4);
    expect(r.warnings.some((w) => w.includes('follows only 0.74"'))).toBe(true);
  });
  it('steps are ordered: loop field before the rear pouch, front loop before the front pouches', () => {
    const ids = stepIds(r);
    for (const id of ['lid-root-loop', 'lid-front', 'lid-make', 'lid-fit']) expect(ids).toContain(id);
    expectOrdered(r);
    expect(ids.indexOf('lid-root-loop')).toBeLessThan(ids.indexOf('sc-rear-pouch'));
    expect(ids.indexOf('lid-front')).toBeLessThan(ids.indexOf('sc-front-pouches'));
    expect(r.steps.find((s) => s.id === 'sc-front-pouches')!.dependsOn).toContain('lid-front');
    expect(r.steps.find((s) => s.id === 'lid-make')!.dependsOn).toEqual(['sc-cut']);
    expect(ids.indexOf('lid-fit')).toBeGreaterThan(ids.indexOf('sc-cradles'));
    expect(ids).not.toContain('lid-closure');
    expect(r.warnings.some((w) => w.includes('below the lid fold'))).toBe(false);
    expect(r.steps.find((s) => s.id === 'sc-cut')!.body).toContain('Back 8.8" × 11.74"');
  });
  it('two deep with a cord front', () => {
    const b = buildPattern({ ...D, lid_front_closure: 'bungee' });
    expect(noVelcroPieces(b.pattern.pieces)).toBe(true);
    expect(piece(b.pattern.pieces, 'lid-front-hook')).toBeUndefined();
    expect(b.bom.hardware.find((h) => h.id === 'lid-cord-lock')!.quantity).toBe(2);
    expect(b.derived.flapLengthIn).toBeCloseTo(9.8375, 6); // 3 + 2.325 + 2.0125 + 2.5
  });
});

describe('E: validation', () => {
  const errs = (i: MagPouchInputs): Record<string, string> => {
    const v = validateInputs(i);
    return v.ok ? {} : v.errors;
  };
  it('the fixtures validate', () => {
    for (const f of [A, B, C, D]) expect(validateInputs(f)).toEqual({ ok: true });
  });
  it('construction, retention, closure and numbers', () => {
    const { construction: _c, ...folded } = A;
    expect(errs({ ...folded, cell_count: 1 }).lid_style).toBe('A removable lid needs the pleated card; the folded-T body carries its lid in one piece.');
    const msg = 'A removable lid closes with Velcro or a shock cord: pick the Velcro lid, then choose the front closure.';
    expect(errs({ ...A, retention: 'flap_snap' }).retention).toBe(msg);
    expect(errs({ ...A, retention: 'open_top_bungee' }).retention).toBe(msg);
    expect(errs({ ...A, lid_root_hook: 0.5 }).lid_root_hook).toBeDefined();
    expect(errs({ ...A, lid_root_hook: 7 }).lid_root_hook).toBeDefined();
    expect(errs({ ...A, lid_root_travel: 7 }).lid_root_travel).toBeDefined();
    expect(errs({ ...A, lid_root_travel: -1 }).lid_root_travel).toBeDefined();
    expect(errs({ ...A, lid_front_closure: 'snap' as never }).lid_front_closure).toBeDefined();
    expect(validateInputs({ ...A, lid_root_hook: 6, lid_root_travel: 0 })).toEqual({ ok: true });
  });
  it('the back grows to fit: no back-wall or lid-width errors any more', () => {
    // A 4" magazine at 40% coverage (a 1.6" pouch) used to be refused as too short.
    const short: MagPouchInputs = { ...C, magazine: { mode: 'custom', width: 2.5, thickness: 0.9, height: 4, units: 'in' }, exposed_percentage: 0.4 };
    expect(errs(short).lid_style).toBeUndefined();
    expect(validateInputs(short)).toEqual({ ok: true });
    // A 2" back hem on a 2.75" cell used to be refused as too narrow.
    expect(errs({ ...C, back_hem: 2 }).lid_style).toBeUndefined();
    expect(errs({ ...D, lid_root_hook: 5 }).lid_root_hook).toBeUndefined();
  });
  it('a shock cord lid ignores the hidden hook and loop lengths', () => {
    // Velcro front: a 3.5" reach is more than the 3" hook, so it is refused.
    expect(errs({ ...A, closure_overlap: 3.5 }).closure_overlap).toBeDefined();
    expect(validateInputs({ ...B, closure_overlap: 3.5 })).toEqual({ ok: true });
    const e = errs({ ...B, flap_length: 2.5 });
    expect(e.hook_length).toBeUndefined();
    expect(e.loop_length).toBeUndefined();
    // A removable lid ignores flap_length (resolve does), so a stale one raises no hook or loop error.
    expect(validateInputs({ ...A, flap_length: 2.5 })).toEqual({ ok: true });
    expect(validateInputs({ ...D, flap_length: 2.5 })).toEqual({ ok: true });
    // A sewn lid still checks it.
    expect(errs({ ...A, lid_style: undefined, flap_length: 2.5 }).hook_length).toBeDefined();
  });
  it('a removable Velcro lid checks the reach against the hook only, not the sewn 4" loop default', () => {
    expect(validateInputs({ ...C, hook_length: 5, closure_overlap: 4.5 })).toEqual({ ok: true });
    // An entered loop shorter than the reach still errors.
    expect(errs({ ...C, hook_length: 5, closure_overlap: 4.5, loop_length: 4 }).closure_overlap).toBeDefined();
    // The hook still bounds it.
    expect(errs({ ...C, hook_length: 4, closure_overlap: 4.5 }).closure_overlap).toBeDefined();
  });
  it('a sewn lid ignores all four inputs', () => {
    expect(validateInputs({ ...A, lid_style: 'sewn', lid_root_hook: 99 })).toEqual({ ok: true });
    expect(validateInputs({ ...A, lid_style: undefined, lid_root_hook: 99, lid_root_travel: 99, lid_front_closure: 'snap' as never })).toEqual({ ok: true });
  });
});

describe('F: a sewn lid is unchanged', () => {
  it('has no lid piece, a combined back and no removable derived keys', () => {
    const { lid_style: _l, ...sewn } = A;
    for (const input of [sewn, { ...sewn, lid_style: 'sewn' as const, lid_root_hook: 4, lid_front_closure: 'bungee' as const }]) {
      const r = buildPattern(input);
      expect(piece(r.pattern.pieces, 'lid')).toBeUndefined();
      expect(need(r.pattern.pieces, 'back').name).toBe('Back panel + lid');
      expect('lidStyle' in r.derived).toBe(false);
      expect('lidBackRiseIn' in r.derived).toBe(false);
      expect('lidRootHookIn' in r.derived).toBe(false);
      expect(r.pattern.pieces.some((p) => p.paths.some((x) => x.id === 'cell-top'))).toBe(false);
      expect(stepIds(r)).toContain('pc-lid');
      expect(piece(r.pattern.pieces, 'velcro-hook')).toBeDefined();
      expect(stepIds(r)).toContain('lid-closure');
    }
    const two = buildPattern({ ...sewn, cells_deep: 2 });
    expect(need(two.pattern.pieces, 'back').name).toBe('Back panel + lid (stacked cells)');
    expect('lidStyle' in two.derived).toBe(false);
  });
  it('a removable lid on the folded-T body (invalid) falls back to sewn when built', () => {
    const { construction: _c, ...folded } = A;
    const r = buildPattern({ ...folded, cell_count: 1 });
    expect('lidStyle' in r.derived).toBe(false);
  });
});

describe('G: review fixes (2026-12-28)', () => {
  it('a shock cord reach past the pouch front never prints a negative drop', () => {
    const r = buildPattern({ ...B, closure_overlap: 4 });
    const text = [...r.steps.map((s: { id: string }) => s.body), ...r.warnings.map((w: { message?: string }) => w.message ?? String(w))].join('\n');
    expect(text).not.toMatch(/-\d+(\.\d+)?"/);
    expect(text).toMatch(/shorten the closure reach/);
  });

  it('the summary tags the back height mock-derived when the warning does, and not otherwise', () => {
    const lowEntered = buildPattern({ ...D, back_height_above_pouch: 3 });
    const highEntered = buildPattern({ ...D, back_height_above_pouch: 8 });
        expect(lowEntered.derived?.backHeightMockDerived).toBe(false);
    expect(highEntered.derived?.backHeightMockDerived).toBe(true);
  });

  it('two deep: the front loop step waits for the face PALS bars', () => {
    const r = buildPattern({ ...D, face_pals: true });
    const front = r.steps.find((s: { id: string }) => s.id === 'lid-front');
    expect(front?.dependsOn).toContain('face-pals-sew');
  });
});
