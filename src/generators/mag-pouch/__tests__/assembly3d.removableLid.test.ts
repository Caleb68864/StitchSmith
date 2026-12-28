// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { buildPattern } from '../buildPattern.js';
import { resolveMagPouch } from '../resolve.js';
import { magPouchStackedAssembly, oneDeepFoldSeams, oneDeepCardPlacements, backLidLengthIn } from '../assembly3d.js';
import type { MagPouchInputs } from '../types.js';
import type { SeamSpec } from '../../../lib/cloth-engine/index.js';
import { FRONT_POUCH_BOTTOM_HEM_MM } from '../../../lib/pouch-engine/construction/stackedCells.js';

// .308 card, 2 cells (hand-computed): back rise 6" (hook 3" + travel 3"), back hem 1", pouch 3.7375", exposed 2.0125",
// cell pitch 4.5", lid 11" x 12.3625" (cut), pull channel 1.5", front hook 3".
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
const SEWN: MagPouchInputs = { ...A, lid_style: undefined };

const seam = (seams: SeamSpec[], label: string): SeamSpec => {
  const s = seams.find((x) => x.label === label);
  if (!s) throw new Error(`no seam ${label}`);
  return s;
};
const midX = (e: { from: { x: number }; to: { x: number } }) => (e.from.x + e.to.x) / 2;
const midY = (e: { from: { y: number }; to: { y: number } }) => (e.from.y + e.to.y) / 2;

describe('removable lid in the 3D view: one deep', () => {
  it('backLidLengthIn is the 6" back rise for a removable lid and the lid length for a sewn one', () => {
    expect(backLidLengthIn(resolveMagPouch(A))).toBe(6);
    expect(backLidLengthIn(resolveMagPouch(SEWN))).toBeCloseTo(9.375, 9);
  });

  it('places the one lid up the raised back, its root end (hem fold) 0.9875" below the back top hem fold', () => {
    const lid = oneDeepCardPlacements(resolveMagPouch(A)).lid;
    expect(lid.dx).toBe(0);
    expect(lid.dy).toBeCloseTo((6 - 2.0125 - 3) * 25.4, 9); // 25.0825
    expect(lid.dz).toBeGreaterThan(0);
    // The root point is inside the root section: between the top hem fold (25.4) and the bend (101.6), on the lid.
    expect(lid.rootPoint!.y).toBeGreaterThan(25.4);
    expect(lid.rootPoint!.y).toBeLessThan(101.6);
    expect(lid.rootPoint!.x).toBeCloseTo(139.7, 9);
  });

  it('the bend lands on the magazine top: lid bend y + dy = cell-top line - exposed height', () => {
    const lid = oneDeepCardPlacements(resolveMagPouch(A)).lid;
    expect(101.6 + (lid.dy ?? 0)).toBeCloseTo(177.8 - 51.1175, 9);
  });

  it('a sewn card has no lid placement and keeps the old face numbers', () => {
    const p = oneDeepCardPlacements(resolveMagPouch(SEWN));
    expect('lid' in p).toBe(false);
    expect(p.face.dy).toBeCloseTo(25.4 + 238.125 + 94.9325 - 2 * 94.9325, 9); // 168.5925
  });

  it('the face sits below the back rise', () => {
    expect(oneDeepCardPlacements(resolveMagPouch(A)).face.dy).toBeCloseTo(25.4 + 152.4 + 94.9325 - 2 * 94.9325, 9);
  });

  it('a lid root seam per column, from the hook patch centre on the lid to the same height on the back loop field', () => {
    const seams = oneDeepFoldSeams(resolveMagPouch(A));
    const root1 = seam(seams, 'lid root 1');
    expect(root1.a.pieceId).toBe('lid');
    expect(midX(root1.a)).toBeCloseTo(82.55, 9);
    expect(midY(root1.a)).toBeCloseTo(63.5, 9); // hem + hook / 2
    expect(root1.b.pieceId).toBe('back');
    expect(midX(root1.b)).toBeCloseTo(82.55, 9);
    expect(midY(root1.b)).toBeCloseTo(25.4 + 25.0825 + 38.1, 9); // 88.5825
    // The lid y plus the placement dy is the back y: the two ends of the seam coincide when the lid is placed.
    expect(midY(root1.a) + (oneDeepCardPlacements(resolveMagPouch(A)).lid.dy ?? 0)).toBeCloseTo(midY(root1.b), 9);
    const root2 = seam(seams, 'lid root 2');
    expect(midX(root2.a)).toBeCloseTo(196.85, 9);
    expect(midX(root2.b)).toBeCloseTo(196.85, 9);
    expect(seams.filter((s) => (s.label ?? '').startsWith('lid root')).length).toBe(2);
  });

  it('a three-cell card has a root seam and a closure for every column', () => {
    const r = resolveMagPouch({ ...A, cell_count: 3 });
    const seams = oneDeepFoldSeams(r);
    expect(seams.filter((s) => (s.label ?? '').startsWith('lid root')).map((s) => s.label)).toEqual(['lid root 1', 'lid root 2', 'lid root 3']);
    expect(seams.filter((s) => (s.label ?? '').startsWith('closure')).map((s) => s.label)).toEqual(['closure 1', 'closure 2', 'closure 3']);
    expect(oneDeepCardPlacements(r).lid.dx).toBe(0);
  });

  it('a closure per cell, on the lid at the middle of the front hook strip; the side seams run under the rise', () => {
    const seams = oneDeepFoldSeams(resolveMagPouch(A));
    expect(seams.filter((s) => (s.label ?? '').startsWith('closure')).length).toBe(2);
    const c1 = seam(seams, 'closure 1');
    expect(c1.a.pieceId).toBe('lid');
    expect(midX(c1.a)).toBeCloseTo(82.55, 9);
    expect(midY(c1.a)).toBeCloseTo(250.5075 - 38.1, 9); // 212.4075
    expect(midX(seam(seams, 'closure 2').a)).toBeCloseTo(196.85, 9);
    const side = seam(seams, 'outer side');
    expect(side.b.pieceId).toBe('back');
    expect(side.b.from.y).toBeCloseTo(25.4 + 152.4 + 94.9325, 9); // 272.7325
    expect(side.b.to.y).toBeCloseTo(177.8, 9);
  });

  it('a shock cord closure sits on the cord tab 12 mm above the lid tip hem', () => {
    const seams = oneDeepFoldSeams(resolveMagPouch({ ...A, lid_front_closure: 'bungee' }));
    const c1 = seam(seams, 'closure 1');
    expect(c1.a.pieceId).toBe('lid');
    expect(midY(c1.a)).toBeCloseTo(275.9075 - 25.4 - 12, 9); // 238.5075
  });

  it('a shock cord closure meets the face at the cord anchor below the mouth, not at the hidden hook length', () => {
    // Face layout (oneDeepFoldSeams): the outer half runs y = akHem (the pouch bottom) to akHem + cardH (its mouth fold).
    // .308 has no AK face hem, so akHem = 0; cardH = 3.7375" = 94.9325 mm.
    // Cord anchor below the mouth = min(reach 2.5" + 1.5", pouch front 3.7375" - 1/2") = 3.2375" = 82.2325 mm.
    // Face y = 0 + 94.9325 - 82.2325 = 12.7 mm (the hook-derived value would have been 94.9325 - 63.5 + 38.1 = 69.5325).
    const seams = oneDeepFoldSeams(resolveMagPouch({ ...A, lid_front_closure: 'bungee' }));
    const c1 = seam(seams, 'closure 1');
    expect(c1.b.pieceId).toBe('face');
    expect(midY(c1.b)).toBeCloseTo(12.7, 9);
    expect(midX(c1.b)).toBeCloseTo(seam(oneDeepFoldSeams(resolveMagPouch(A)), 'closure 1').b.from.x + 15, 9);
    // A Velcro lid keeps the hook-derived face point: 3.7375" - 2.5" + 3"/2 = 2.7375" = 69.5325 mm.
    expect(midY(seam(oneDeepFoldSeams(resolveMagPouch(A)), 'closure 1').b)).toBeCloseTo(69.5325, 9);
  });

  it('a sewn lid keeps the closure on the back and has no lid root seams', () => {
    const seams = oneDeepFoldSeams(resolveMagPouch(SEWN));
    const c1 = seam(seams, 'closure 1');
    expect(c1.a.pieceId).toBe('back');
    expect(midY(c1.a)).toBeCloseTo(101.6, 9);
    expect(seams.some((s) => (s.label ?? '').startsWith('lid root'))).toBe(false);
  });
});

describe('removable lid in the 3D view: two deep', () => {
  const S: MagPouchInputs = { ...A, cells_deep: 2 };
  const asm = magPouchStackedAssembly(buildPattern(S).pattern.pieces, resolveMagPouch(S));

  it('places the lid, roots it in every column and starts one closure on it', () => {
    expect(asm).not.toBeNull();
    if (!asm) return;
    expect(asm.placements.lid.dx).toBe(0);
    expect(asm.placements.lid.dy).toBeCloseTo(25.0825, 9);
    expect(asm.seams.filter((s) => (s.label ?? '').startsWith('lid root')).map((s) => s.label)).toEqual(['lid root 1', 'lid root 2']);
    expect(asm.seams.filter((s) => (s.label ?? '').startsWith('closure')).length).toBe(1);
    const root = seam(asm.seams, 'lid root 1');
    expect(root.a.pieceId).toBe('lid');
    expect(root.b.pieceId).toBe('back');
    expect(midX(root.a)).toBeCloseTo(25.4 + 43.18, 9); // hem + half the 3.4" cell
    expect(midX(root.b)).toBeCloseTo(25.4 + 43.18, 9);
    expect(midY(root.b)).toBeCloseTo(88.5825, 9);
    expect(midX(seam(asm.seams, 'lid root 2').a)).toBeCloseTo(25.4 + 1.5 * 86.36, 9);
    const closure = seam(asm.seams, 'closure 1');
    expect(closure.a.pieceId).toBe('lid');
    expect(midX(closure.a)).toBeCloseTo(25.4 + 43.18, 9);
    expect(midY(closure.a)).toBeCloseTo(338.7725 - 25.4 - 38.1 - 38.1, 9); // 237.1725
    const lid = asm.pieces.filter((p) => p.id === 'lid');
    expect(lid.length).toBe(1);
    expect(lid[0].quantity).toBe(1);
    expect(asm.pins.every((p) => 'rect' in p && p.rect.y0 === 0)).toBe(true);
  });
});

describe('removable lid in the 3D view: two deep, shock cord', () => {
  it('the front pouch end of the closure is the cord anchor below the front pouch mouth fold', () => {
    const S: MagPouchInputs = { ...A, cells_deep: 2, lid_front_closure: 'bungee' };
    const asm = magPouchStackedAssembly(buildPattern(S).pattern.pieces, resolveMagPouch(S))!;
    const closure = seam(asm.seams, 'closure 1');
    expect(closure.b.pieceId).toBe('stack-front-pouch');
    // Mouth fold at pouchHeight + half the bottom hem; the anchor is min(4", 3.7375" - 1/2") = 82.2325 mm below it.
    expect(midY(closure.b)).toBeCloseTo(94.9325 + FRONT_POUCH_BOTTOM_HEM_MM / 2 - 82.2325, 9);
    expect(closure.a.pieceId).toBe('lid');
  });
});

describe('removable lid in the 3D view: two deep with an entered back height', () => {
  const rootY = (inputs: MagPouchInputs): number => {
    const asm = magPouchStackedAssembly(buildPattern(inputs).pattern.pieces, resolveMagPouch(inputs));
    expect(asm).not.toBeNull();
    return midY(seam(asm!.seams, 'lid root 1').b);
  };
  it('uses the real back height above the pouch for the lid root seam', () => {
    // backHem + above - exposed - hook / 2
    expect(rootY({ ...A, cells_deep: 2 })).toBeCloseTo(25.4 + 152.4 - 51.1175 - 38.1, 9); // 88.5825
    expect(rootY({ ...A, cells_deep: 2, back_height_above_pouch: 8 })).toBeCloseTo(25.4 + 203.2 - 51.1175 - 38.1, 9); // 139.3825
  });
  it('the lid bend stays at the magazine top whatever the back height', () => {
    for (const above of [undefined, 8]) {
      const inputs: MagPouchInputs = { ...A, cells_deep: 2, back_height_above_pouch: above };
      const r = resolveMagPouch(inputs);
      const asm = magPouchStackedAssembly(buildPattern(inputs).pattern.pieces, r)!;
      const mouthY = 25.4 + (above ?? 6) * 25.4; // the cell-top line on the back
      expect(101.6 + (asm.placements.lid.dy ?? 0)).toBeCloseTo(mouthY - 51.1175, 9);
    }
  });
  it('an entered height below hook + travel is not used', () => {
    expect(rootY({ ...A, cells_deep: 2, back_height_above_pouch: 2 })).toBeCloseTo(88.5825, 9);
  });
});
