// @vitest-environment node
/**
 * stackedCard.test.ts: the two-deep Mag Pouch card, pinned to the literal values in
 * the roadmap 2a spec (computed by hand from the vault table
 * rigs/stacked-mag-cell-geometry.md).
 */
import { describe, it, expect } from 'vitest';
import { buildPattern } from '../buildPattern.js';
import { validateInputs } from '../inputs.js';
import type { MagPouchInputs } from '../types.js';
import { bboxFromPiece } from '../../../lib/pattern-engine/geometry/bbox.js';
import { patternToSvg } from '../../../lib/pattern-engine/exports/svg.js';
import type { Piece } from '../../../lib/pattern-engine/graph/Piece.js';
import { resolveMagPouch } from '../resolve.js';
import { stackedStacks } from '../stackedCard.js';
import { stackTotal } from '../../../lib/pattern-engine/seams/stack.js';

const IN = 25.4;

const S308: MagPouchInputs = {
  magazine: { mode: 'predefined', presetId: 'pmag_308_20', units: 'in' },
  construction: 'pleated_card',
  cell_count: 2,
  cells_deep: 2,
  exposed_percentage: 0.65,
  retention: 'open_top_bungee',
  attachment: 'pals',
  drainage: 'open_corner',
  seamAllowance: 0.375,
};

const S556: MagPouchInputs = {
  magazine: { mode: 'predefined', presetId: 'ar15_30_round', units: 'in' },
  construction: 'pleated_card',
  cell_count: 1,
  cells_deep: 2,
  wrap_allowance: 0.75,
  back_height_above_pouch: 1.5,
  retention: 'velcro_dot',
  attachment: 'velcro_panel',
  drainage: 'open_corner',
  seamAllowance: 0.375,
};

const byId = (pieces: Piece[], id: string): Piece => {
  const p = pieces.find((x) => x.id === id);
  if (!p) throw new Error(`no piece ${id}`);
  return p;
};
const size = (pieces: Piece[], id: string) => bboxFromPiece(byId(pieces, id));

function expectSize(pieces: Piece[], id: string, wIn: number, hIn?: number) {
  const b = size(pieces, id);
  expect(b.width).toBeCloseTo(wIn * IN, 4);
  if (hIn !== undefined) expect(b.height).toBeCloseTo(hIn * IN, 4);
}

describe('two-deep card: .308 two-cell bungee (S308)', () => {
  const result = buildPattern(S308);
  const pieces = result.pattern.pieces;

  it('validates', () => {
    expect(validateInputs(S308)).toEqual({ ok: true });
  });

  it('emits the stacked pieces in order and none of the one-deep ones', () => {
    expect(pieces.map((p) => p.id)).toEqual([
      'back', 'stack-rear-pouch', 'stack-front-pouch', 'stack-divider', 'stack-bridge', 'stack-cradle',
      'stack-pull-tab', 'stack-bungee', 'stack-cell-velcro', 'pals-back-row', 'pals-mount-strap',
    ]);
    for (const id of ['face', 'cradle-strip', 'interior-loop']) expect(pieces.some((p) => p.id === id)).toBe(false);
  });

  it('cuts every piece at the spec size and quantity', () => {
    expectSize(pieces, 'back', 8.8, 6.7375);
    expectSize(pieces, 'stack-rear-pouch', 7.8, 7.475);
    expect(byId(pieces, 'stack-rear-pouch').quantity).toBe(1);
    expectSize(pieces, 'stack-front-pouch', 4.9, 8.475);
    expect(byId(pieces, 'stack-front-pouch').quantity).toBe(2);
    expectSize(pieces, 'stack-divider', 6.8, 7.475);
    expectSize(pieces, 'stack-bridge', 6.8, 1);
    expectSize(pieces, 'stack-cradle', 4.325, 2);
    expect(byId(pieces, 'stack-cradle').quantity).toBe(2);
    expectSize(pieces, 'stack-pull-tab', 3.5, 1);
    expect(byId(pieces, 'stack-pull-tab').quantity).toBe(4);
    expect(size(pieces, 'stack-bungee').width).toBeCloseTo(18.125 * IN, 4);
    expect(byId(pieces, 'stack-bungee').quantity).toBe(4);
    expectSize(pieces, 'stack-cell-velcro', 2, 6.35375);
    expect(byId(pieces, 'stack-cell-velcro').quantity).toBe(4);
    expect(pieces.some((p) => p.id === 'face-pals-bar')).toBe(false);
    expect(size(pieces, 'pals-back-row').width).toBeCloseTo(7.8 * IN, 4);
    expect(byId(pieces, 'pals-back-row').quantity).toBe(2);
    // 6.8" back / 1.5" pitch = 4.53: four whole columns (five 1" straps at 1.5" need 7").
    expect(byId(pieces, 'pals-mount-strap').quantity).toBe(4);
  });

  it('.308 rear cell is 3.4", not the one-deep 4.5"', () => {
    const division = byId(pieces, 'back').paths.find((p) => p.id === 'division-1');
    expect(division).toBeDefined();
    const x = division!.edges[0].start.x;
    expect(x).toBeCloseTo((1 + 3.4) * IN, 4);
    const one = buildPattern({ ...S308, cells_deep: 1 });
    expect(size(one.pattern.pieces, 'back').width).toBeCloseTo(11 * IN, 4);
    expect(one.derived.cellSpanIn).toBe(4.5);
  });

  it('derives the spec numbers', () => {
    const d = result.derived;
    expect(d.cellSpanIn).toBeCloseTo(3.4, 9);
    expect(d.palsColumns).toBe(4);
    expect(d.palsRows).toBe(2);
    expect(d.pouchHeightIn).toBeCloseTo(3.7375, 9);
    expect(d.exposedHeightIn).toBeCloseTo(2.0125, 9);
    expect(d.flapLengthIn).toBe(0);
    expect(d.cellsDeep).toBe(2);
    expect(d.rearCellWidthIn).toBeCloseTo(3.4, 9);
    expect(d.frontCellMarkIn).toBeCloseTo(3.9, 9);
    expect(d.stackDepthIn).toBeCloseTo(2.325, 9);
    expect(d.backHeightAbovePouchIn).toBe(1);
    expect(d.backHeightIn).toBeCloseTo(4.7375, 9);
    expect(d.maxLayers).toBe(12);
    expect(d.caliberLocked).toBe(true);
    expect(d.facePerCellIn).toBeUndefined();
  });

  it('warns: mock-derived back height and wrap, the PALS off-grid span, the layer budget', () => {
    const w = result.warnings;
    const back = w.filter((x) => x.includes('Back height above the pouch'));
    expect(back).toHaveLength(1);
    expect(back[0]).toContain('[mock-derived]');
    expect(back[0]).toContain('defaults to 1"');
    expect(back[0]).toContain('8.8" × 6.74"');
    const wrap = w.filter((x) => x.includes('Wrap allowance defaults to 0.5"'));
    expect(wrap).toHaveLength(1);
    expect(wrap[0]).toContain('[mock-derived]');
    expect(w.some((x) => x.includes('still DRAWN') || x.includes('not drawn'))).toBe(false);
    // One off-grid warning, worded for two deep (no "round the span": the span override is rejected).
    expect(w.filter((x) => x.includes('PALS')).filter((x) => /off the 1\.5" PALS grid|not a multiple/.test(x))).toHaveLength(1);
    expect(w.some((x) => x.includes('Rear cell 3.4" is off the 1.5" PALS grid') && x.includes('6.8" back takes 4 mount straps'))).toBe(true);
    expect(w.some((x) => x.includes('Round the span'))).toBe(false);
    const budget = w.filter((x) => x.startsWith('Layer budget:'));
    expect(budget).toHaveLength(1);
    expect(budget[0]).toContain('the outer sides 12');
  });

  it('BOM matches the drawing', () => {
    const m = (id: string) => result.bom.materials.find((x) => x.id === id);
    expect(m('body-fabric')?.quantity).toBe(4);
    expect(m('body-fabric')?.notes).toContain('self-lined');
    expect(m('bungee-cord')?.cutLengthMm).toBeCloseTo(460.375, 3);
    expect(m('bungee-cord')?.quantity).toBe(4);
    expect(m('pull-tab-webbing')?.quantity).toBe(4);
    expect(m('bridge-webbing')?.cutLengthMm).toBeCloseTo(172.72, 3);
    expect(m('bridge-webbing')?.quantity).toBe(1);
    expect(result.bom.hardware.find((h) => h.id === 'cradle-grommet')?.quantity).toBe(4);
    expect(result.bom.hardware.some((h) => h.id === 'cord-lock')).toBe(false);
    expect(m('interior-loop')?.cutWidthMm).toBeCloseTo(50.8, 4);
    expect(m('interior-loop')?.cutLengthMm).toBeCloseTo(161.38525, 4);
    expect(m('interior-loop')?.quantity).toBe(4);
    expect(m('cradle-webbing')?.cutWidthMm).toBeCloseTo(50.8, 4);
    expect(m('cradle-webbing')?.cutLengthMm).toBeCloseTo(109.855, 4);
    expect(m('cradle-webbing')?.quantity).toBe(2);
    expect(m('cradle-webbing')?.cutTag).toBe('mock-derived');
    expect(m('face-pals-webbing')).toBeUndefined();
    expect(m('pals-row-webbing')?.cutLengthMm).toBeCloseTo(198.12, 3);
    expect(m('pals-row-webbing')?.quantity).toBe(2);
    expect(m('mount-strap-webbing')?.cutLengthMm).toBeCloseTo(170.3325, 3);
    expect(m('mount-strap-webbing')?.quantity).toBe(4);
  });

  it('steps run in build order, every dependency is earlier, and the numbers are in the text', () => {
    const ids = result.steps.map((s) => s.id);
    expect(ids.slice(0, 7)).toEqual(['sc-cut', 'sc-hem-back', 'pals-back-rows', 'sc-pouch-prep', 'sc-rear-pouch', 'sc-front-pouches', 'sc-cradles']);
    expect(result.steps.find((s) => s.id === 'sc-cradles')!.body).toContain('both cords on the bridge at the divider');
    expect(result.steps.find((s) => s.id === 'sc-cradles')!.body).not.toContain('face PALS');
    expect(ids[ids.length - 1]).toBe('batch-note');
    ids.forEach((_id, i) => {
      const step = result.steps[i];
      for (const dep of step.dependsOn) expect(ids.indexOf(dep)).toBeGreaterThanOrEqual(0);
      for (const dep of step.dependsOn) expect(ids.indexOf(dep)).toBeLessThan(i);
    });
    const body = (id: string) => result.steps.find((s) => s.id === id)!.body;
    expect(body('sc-rear-pouch')).toContain('3.4"');
    expect(body('sc-front-pouches')).toContain('3.9"');
    expect(body('sc-front-pouches')).toContain('2.33"');
    expect(body('sc-cut')).toContain('8.8"');
  });

  it('face PALS bars are off by default: bungee label, flag and layer stacks', () => {
    const r = resolveMagPouch(S308);
    expect(r.facePals).toBe(false);
    expect(JSON.stringify(byId(pieces, 'stack-bungee').annotations)).toContain('both cords anchor on the bridge at the divider');
    const stacks = stackedStacks(r);
    expect(stackTotal(stacks.find((s) => s.seam === 'each front pouch side')!)).toBe(11);
    expect(Math.max(...stacks.map(stackTotal))).toBe(12);
  });

  it('cut list has the back at its cut size', () => {
    const row = result.cutPieces.find((c) => c.id === 'back');
    expect(row?.widthMm).toBeCloseTo(223.5, 4);
    expect(row?.sizeMm).toBeCloseTo(171.1, 4);
  });

  it('exports an SVG', () => {
    expect(patternToSvg(result.pattern)).toContain('<svg');
  });
});

describe('two-deep card: .308 with face PALS bars on (S308 + face_pals)', () => {
  const on: MagPouchInputs = { ...S308, face_pals: true };
  const result = buildPattern(on);
  const pieces = result.pattern.pieces;

  it('draws six bars and the BOM line', () => {
    expectSize(pieces, 'face-pals-bar', 3.9, 1);
    expect(byId(pieces, 'face-pals-bar').quantity).toBe(6);
    const w = result.bom.materials.find((x) => x.id === 'face-pals-webbing');
    expect(w?.cutLengthMm).toBeCloseTo(99.06, 3);
    expect(w?.quantity).toBe(6);
  });

  it('front pouch side stack is 12 and the cradle step names the face PALS', () => {
    const stacks = stackedStacks(resolveMagPouch(on));
    expect(stackTotal(stacks.find((s) => s.seam === 'each front pouch side')!)).toBe(12);
    expect(result.steps.find((s) => s.id === 'sc-cradles')!.body).toContain('the front cord through the face PALS');
    expect(JSON.stringify(byId(pieces, 'stack-bungee').annotations)).toContain('front cord through the face PALS');
  });
});

describe('two-deep card: 5.56 one-cell Velcro-dot (S556)', () => {
  const result = buildPattern(S556);
  const pieces = result.pattern.pieces;

  it('emits the spec pieces and sizes', () => {
    expect(validateInputs(S556)).toEqual({ ok: true });
    expect(pieces.map((p) => p.id)).toEqual([
      'back', 'stack-rear-pouch', 'stack-front-pouch', 'stack-divider', 'stack-cradle', 'stack-cell-velcro',
      'hook-dot', 'velcro-hook-panel',
    ]);
    expectSize(pieces, 'back', 5.05, 8.75);
    expectSize(pieces, 'stack-front-pouch', 4.8, 11.5);
    expect(byId(pieces, 'stack-front-pouch').quantity).toBe(1);
    expectSize(pieces, 'stack-cradle', 4.125, 2);
    expect(byId(pieces, 'stack-cradle').quantity).toBe(1);
    expectSize(pieces, 'stack-cell-velcro', 2, 8.925);
    expect(byId(pieces, 'stack-cell-velcro').quantity).toBe(2);
    expect(pieces.some((p) => p.id === 'face-pals-bar')).toBe(false);
    const bars = buildPattern({ ...S556, face_pals: true }).pattern.pieces;
    expect(size(bars, 'face-pals-bar').width).toBeCloseTo(3.8 * IN, 4);
    expect(byId(bars, 'face-pals-bar').quantity).toBe(3);
    expect(byId(pieces, 'hook-dot').quantity).toBe(2);
    expect(result.derived.maxLayers).toBe(12);
  });

  it('warns that back height is set, and not that wrap defaults', () => {
    expect(result.warnings.some((x) => x.includes('Back height above the pouch') && x.includes('is set to 1.5"'))).toBe(true);
    expect(result.warnings.some((x) => x.includes('Wrap allowance defaults'))).toBe(false);
  });

  it('BOM carries the hook dots and the back hook panel', () => {
    const m = (id: string) => result.bom.materials.find((x) => x.id === id);
    expect(m('hook-dot')?.quantity).toBe(2);
    expect(m('back-hook-panel')?.cutWidthMm).toBeCloseTo(77.47, 3);
    expect(m('back-hook-panel')?.cutLengthMm).toBeCloseTo(171.45, 3);
  });

  it('steps: the dot comes after the cradles, no one-deep loop or bungee step', () => {
    const ids = result.steps.map((s) => s.id);
    expect(ids.indexOf('retention-velcro-dot')).toBeGreaterThan(ids.indexOf('sc-cradles'));
    expect(ids).not.toContain('interior-loop-sew');
    expect(ids).not.toContain('retention-bungee');
  });

  it('warns when the back covers the grab, and not otherwise', () => {
    const high = buildPattern({ ...S556, back_height_above_pouch: 3 });
    expect(high.warnings.some((x) => x.includes("covers the rear magazine's grab"))).toBe(true);
    expect(result.warnings.some((x) => x.includes("covers the rear magazine's grab"))).toBe(false);
  });
});

describe('two-deep card: options and conventions', () => {
  it('interior_loop off with no retention drops the cell Velcro piece and BOM line', () => {
    const r = buildPattern({ ...S308, retention: 'none', interior_loop: false });
    expect(r.pattern.pieces.some((p) => p.id === 'stack-cell-velcro')).toBe(false);
    expect(r.pattern.pieces.some((p) => p.id === 'interior-loop')).toBe(false);
    expect(r.bom.materials.some((m) => m.id === 'interior-loop')).toBe(false);
  });

  it('Convention B: every edge of every closed outline has an explicit 0 seam allowance', () => {
    for (const input of [S308, S556]) {
      for (const piece of buildPattern(input).pattern.pieces) {
        for (const path of piece.paths.filter((p) => p.closed)) {
          for (const edge of path.edges) {
            expect(piece.seamAllowances?.[edge.id], `${piece.id} ${edge.id}`).toBe(0);
          }
        }
      }
    }
  });
});
