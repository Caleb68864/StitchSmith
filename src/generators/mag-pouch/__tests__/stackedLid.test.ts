// @vitest-environment node
/**
 * stackedLid.test.ts: a lid over the stacked pair on the two-deep Mag Pouch card.
 * Literals are computed by hand from the design (ticket 7), not copied from output.
 * PMAG .308: 2.9 x 1.1 x 5.75; pouch 3.7375, exposed 2.0125, stack depth 2.325,
 * back above pouch 1, back hem 1, overlap 2.5, channel 1.5, hook 3, loop 4.
 */
import { describe, it, expect } from 'vitest';
import { buildPattern } from '../buildPattern.js';
import { validateInputs } from '../inputs.js';
import { resolveMagPouch } from '../resolve.js';
import type { MagPouchInputs } from '../types.js';
import type { Piece } from '../../../lib/pattern-engine/graph/Piece.js';
import { bboxFromPiece } from '../../../lib/pattern-engine/geometry/bbox.js';


const S308L: MagPouchInputs = {
  magazine: { mode: 'predefined', presetId: 'pmag_308_20', units: 'in' },
  construction: 'pleated_card',
  cell_count: 2,
  cells_deep: 2,
  exposed_percentage: 0.65,
  retention: 'flap_velcro',
  attachment: 'pals',
  drainage: 'open_corner',
  seamAllowance: 0.375,
};

const piece = (pieces: Piece[], id: string): Piece => {
  const p = pieces.find((x) => x.id === id);
  if (!p) throw new Error(`no piece ${id}`);
  return p;
};
const pathY = (back: Piece, id: string): number | undefined => back.paths.find((p) => p.id === id)?.edges[0].start.y;
const cutH = (pieces: Piece[]) => {
  const b = bboxFromPiece(piece(pieces, 'back'));
  return b.maxY - b.minY;
};

describe('two-deep card with a Velcro lid', () => {
  const result = buildPattern(S308L);
  const pieces = result.pattern.pieces;
  const back = piece(pieces, 'back');

  it('validates and resolves the lid', () => {
    expect(validateInputs(S308L)).toEqual({ ok: true });
    const r = resolveMagPouch(S308L);
    expect(r.flapLengthIn).toBeCloseTo(9.35, 6);
    expect(r.lidClimbIn).toBeCloseTo(1.0125, 6);
    expect(result.derived.flapLengthIn).toBeCloseTo(9.35, 6);
  });

  it('cuts the back with the lid and lays out its fold lines', () => {
    expect(back.name).toBe('Back panel + lid (stacked cells)');
    const b = bboxFromPiece(back);
    expect(b.width).toBeCloseTo(223.52, 3);
    expect(b.height).toBeCloseTo(408.6225, 3);
    expect(pathY(back, 'pull-channel-fold')).toBeCloseTo(63.5, 3);
    expect(pathY(back, 'lid-crease-front')).toBeCloseTo(178.1175, 3);
    expect(pathY(back, 'lid-crease-top')).toBeCloseTo(237.1725, 3);
    expect(pathY(back, 'lid-fold')).toBeCloseTo(262.89, 3);
    expect(pathY(back, 'pouch-mouth')).toBeCloseTo(288.29, 3);
    const div = back.paths.find((p) => p.id === 'division-1')!.edges[0];
    expect(div.start.y).toBeCloseTo(288.29, 3);
    expect(div.end.y).toBeCloseTo(383.2225, 3);
    expect(div.start.x).toBeCloseTo(111.76, 3);
  });

  it('has Velcro strips per column and no bungee parts', () => {
    const hook = piece(pieces, 'velcro-hook');
    const loop = piece(pieces, 'velcro-loop');
    expect(hook.quantity).toBe(2);
    expect(loop.quantity).toBe(2);
    expect(bboxFromPiece(hook).width).toBeCloseTo(25.4, 3);
    expect(bboxFromPiece(hook).height).toBeCloseTo(76.2, 3);
    expect(bboxFromPiece(loop).width).toBeCloseTo(25.4, 3);
    expect(bboxFromPiece(loop).height).toBeCloseTo(101.6, 3);
    for (const id of ['stack-bungee', 'stack-bridge', 'stack-pull-tab', 'interior-loop']) {
      expect(pieces.some((p) => p.id === id)).toBe(false);
    }
    expect(piece(pieces, 'stack-cradle').quantity).toBe(2);
  });

  it('lists the strips in the BOM and no bungee hardware', () => {
    const m = (id: string) => result.bom.materials.find((x) => x.id === id);
    expect(m('velcro-hook')?.quantity).toBe(2);
    expect(m('velcro-loop')?.quantity).toBe(2);
    expect(m('bungee-cord')).toBeUndefined();
    expect(result.bom.hardware.some((h) => h.id === 'cradle-grommet')).toBe(false);
    expect(m('body-fabric')?.notes).toContain('223.5 × 408.6 mm');
  });

  it('writes the lid step and the mock-derived warning', () => {
    const step = result.steps.find((s) => s.id === 'sc-lid');
    expect(step).toBeDefined();
    expect(step!.body).toContain('9.35"');
    expect(step!.group).toBe('Closure');
    expect(step!.dependsOn).toEqual(['sc-cradles']);
    expect(result.steps.find((s) => s.id === 'sc-cut')!.body).toContain('Back 8.8" × 16.09"');
    expect(result.warnings.some((w) => w.startsWith('[mock-derived] Lid length 9.35"'))).toBe(true);
  });
});

describe('two-deep lid variants', () => {
  it('snap: no channel, shorter lid, snap hardware per column', () => {
    const inputs = { ...S308L, retention: 'flap_snap' } as const;
    expect(validateInputs(inputs)).toEqual({ ok: true });
    const result = buildPattern(inputs);
    expect(result.derived.flapLengthIn).toBeCloseTo(7.85, 6);
    expect(cutH(result.pattern.pieces)).toBeCloseTo(370.5225, 3);
    expect(piece(result.pattern.pieces, 'back').paths.some((p) => p.id === 'pull-channel-fold')).toBe(false);
    expect(result.bom.hardware.find((h) => h.id === 'snap')?.quantity).toBe(2);
    expect(result.pattern.pieces.some((p) => p.id === 'velcro-hook')).toBe(false);
  });

  it('a back standing at the magazine tops has no climb: the lid fold is the corner', () => {
    const inputs: MagPouchInputs = { ...S308L, back_height_above_pouch: 3 };
    const r = resolveMagPouch(inputs);
    expect(r.lidClimbIn).toBe(0);
    // The back is 3" above the mouth, taller than the 2.0125" exposed magazine, so the lid drops 3" down the front:
    // 0 + 2.325 + 3 + 2.5 + 1.5 = 9.325.
    expect(r.lidDownIn).toBe(3);
    expect(r.flapLengthIn).toBeCloseTo(9.325, 6);
    const back = piece(buildPattern(inputs).pattern.pieces, 'back');
    expect(back.paths.some((p) => p.id === 'lid-crease-top')).toBe(false);
    expect(back.paths.find((p) => p.id === 'lid-fold')!.label).toContain('(90°)');
    // Front crease one stack depth above the lid fold: (1 + 9.325 - 2.325)" = 8" = 203.2 mm.
    expect(pathY(back, 'lid-crease-front')).toBeCloseTo(203.2, 3);
  });

  it('an entered lid shorter than the stack needs is called out', () => {
    const result = buildPattern({ ...S308L, flap_length: 5 });
    // Needs 9.35", has 5": 4.35" short.
    expect(result.warnings.some((w) => w.startsWith('[mock-derived] Lid length is set to 5"; the arithmetic over the stack gives 9.35"'))).toBe(true);
    expect(result.warnings.some((w) => w.startsWith('The 5" lid is 4.35" shorter than the stack needs'))).toBe(true);
    // The default lid gets neither.
    expect(buildPattern(S308L).warnings.some((w) => w.includes('shorter than the stack needs'))).toBe(false);
  });

  it('a Velcro lid with face PALS bars on is allowed, with a shared-face warning', () => {
    const inputs: MagPouchInputs = { ...S308L, face_pals: true };
    expect(validateInputs(inputs)).toEqual({ ok: true });
    const result = buildPattern(inputs);
    // Loop field 4" (default), front pouch face 3.7375" tall, shown as 3.74".
    expect(result.warnings.filter((w) => w.startsWith('The lid\'s 4" loop field and the face PALS bars share each front pouch face (3.74" tall)'))).toHaveLength(1);
    // Both sets of parts are still cut: 3 bars on each of 2 front pouches, one loop per column.
    expect(result.pattern.pieces.find((p) => p.id === 'face-pals-bar')!.quantity).toBe(6);
    expect(result.pattern.pieces.find((p) => p.id === 'velcro-loop')!.quantity).toBe(2);
    // Not raised without the bars, nor for a snap lid with them.
    expect(buildPattern(S308L).warnings.some((w) => w.includes('share each front pouch face'))).toBe(false);
    expect(buildPattern({ ...inputs, retention: 'flap_snap' }).warnings.some((w) => w.includes('share each front pouch face'))).toBe(false);
  });

  it('labels the hook and loop strips with the column count', () => {
    const pieces = buildPattern(S308L).pattern.pieces;
    const label = (id: string) => pieces.find((p) => p.id === id)!.annotations!.find((a) => a.kind === 'label')!.label;
    expect(label('velcro-hook')).toContain('2 × 25.4 × 76.2 mm');
    expect(label('velcro-loop')).toContain('2 × 25.4 × 101.6 mm');
  });

  it('an entered flap_length wins', () => {
    const inputs: MagPouchInputs = { ...S308L, flap_length: 10 };
    const result = buildPattern(inputs);
    expect(result.derived.flapLengthIn).toBe(10);
    expect(cutH(result.pattern.pieces)).toBeCloseTo(425.1325, 3);
  });

  it('rejects a Kydex wedge two deep', () => {
    const v = validateInputs({ ...S308L, retention: 'kydex_wedge' });
    expect(v.ok).toBe(false);
    if (!v.ok) expect(v.errors).toHaveProperty('retention');
  });

  it('a bungee card has no lid and the plain back', () => {
    const inputs: MagPouchInputs = { ...S308L, retention: 'open_top_bungee' };
    const result = buildPattern(inputs);
    expect(cutH(result.pattern.pieces)).toBeCloseTo(171.1325, 3);
    expect(piece(result.pattern.pieces, 'back').paths.some((p) => p.id.startsWith('lid-'))).toBe(false);
    expect(result.derived.flapLengthIn).toBe(0);
    expect(result.steps.some((s) => s.id === 'sc-lid')).toBe(false);
  });
});
