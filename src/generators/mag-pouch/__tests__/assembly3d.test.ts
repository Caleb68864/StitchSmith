// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { buildPattern } from '../buildPattern.js';
import { resolveMagPouch } from '../resolve.js';
import { magPouchStackedAssembly, oneDeepFoldSeams } from '../assembly3d.js';
import type { MagPouchInputs } from '../types.js';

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

describe('magPouchStackedAssembly', () => {
  it('assembles the two-deep .308 card', () => {
    const asm = magPouchStackedAssembly(buildPattern(S308).pattern.pieces, resolveMagPouch(S308));
    expect(asm).not.toBeNull();
    if (!asm) return;
    const head = asm.pieces.slice(0, 3);
    expect(head.map((p) => p.id)).toEqual(['back', 'stack-rear-pouch', 'stack-front-pouch']);
    expect(head.every((p) => p.quantity === 1)).toBe(true);
    expect(asm.object.base.pieceId).toBe('back');
    expect(asm.object.base.point.x).toBeCloseTo(25.4 + 43.18, 3);
    expect(asm.object.base.point.y).toBeCloseTo(145.7325, 3);
    expect(asm.seams.length).toBe(11);
    const ids = new Set(['back', 'stack-rear-pouch', 'stack-front-pouch']);
    for (const s of asm.seams) {
      expect(ids.has(s.a.pieceId)).toBe(true);
      expect(ids.has(s.b.pieceId)).toBe(true);
    }
    expect(asm.pins.length).toBe(3);
    expect(asm.pins.every((p) => p.pieceId === 'back')).toBe(true);
    // One magazine only: no second-magazine collider (see the module comment).
    expect('solids' in asm).toBe(false);
  });

  it('without a lid the pins start at 0 and there is no closure seam', () => {
    const asm = magPouchStackedAssembly(buildPattern(S308).pattern.pieces, resolveMagPouch(S308))!;
    expect(asm.pins.every((p) => 'rect' in p && p.rect.y0 === 0)).toBe(true);
    expect(asm.seams.some((s) => s.label === 'closure 1')).toBe(false);
  });

  it('with a lid the pins start at the lid fold and one closure seam joins the lid tip to the front pouch', () => {
    const lidInputs: MagPouchInputs = { ...S308, retention: 'flap_velcro' };
    const asm = magPouchStackedAssembly(buildPattern(lidInputs).pattern.pieces, resolveMagPouch(lidInputs))!;
    expect(asm.pins.length).toBe(3);
    for (const p of asm.pins) expect('rect' in p ? p.rect.y0 : NaN).toBeCloseTo(262.89, 3);
    const closures = asm.seams.filter((s) => s.label === 'closure 1');
    expect(closures.length).toBe(1);
    expect(asm.seams.length).toBe(12);
    const c = closures[0];
    expect(c.samples).toBe(3);
    expect(c.a.pieceId).toBe('back');
    expect(c.b.pieceId).toBe('stack-front-pouch');
    // Hook centre: 1" tip hem + 1.5" pull channel + 3"/2 = 4" = 101.6 mm from the lid tip; front: pouch mouth fold less (2.5" - 1.5").
    expect(c.a.from.y).toBeCloseTo(101.6, 3);
    expect(c.b.from.y).toBeCloseTo(3.7375 * 25.4 + 12.7 - (63.5 - 38.1), 3);
  });

  it('returns null for a one-deep card', () => {
    const one: MagPouchInputs = { ...S308, cells_deep: 1 };
    expect(magPouchStackedAssembly(buildPattern(one).pattern.pieces, resolveMagPouch(one))).toBeNull();
  });
});

describe('oneDeepFoldSeams: the lid closure sits at the hook centre, past the pull channel', () => {
  // One-deep .308 card, two cells on PALS: span 4.5", back hem 1", hook 3", closure reach 2.5", pouch 3.7375".
  const card: MagPouchInputs = { ...S308, cells_deep: 1, retention: 'flap_velcro' };
  const closures = (i: MagPouchInputs) => oneDeepFoldSeams(resolveMagPouch(i)).filter((s) => s.label?.startsWith('closure'));

  it('Velcro lid: 1" tip hem + 1.5" pull channel + half the 3" hook = 4" from the lid tip', () => {
    const c = closures(card);
    expect(c.length).toBe(2);
    expect(c[0].a.pieceId).toBe('back');
    expect(c[0].a.from.y).toBeCloseTo(101.6, 3);
    expect(c[0].a.to.y).toBeCloseTo(101.6, 3);
    // Cell 1 centre: 1" hem + 4.5"/2 = 3.25" = 82.55 mm, 15 mm either side.
    expect(c[0].a.from.x).toBeCloseTo(67.55, 3);
    expect(c[0].a.to.x).toBeCloseTo(97.55, 3);
    // Cell 2 centre: 1" + 6.75" = 196.85 mm.
    expect(c[1].a.from.x).toBeCloseTo(181.85, 3);
    // The face side is untouched by the pull channel: 3.7375" - 2.5" + 1.5" = 2.7375" = 69.5325 mm.
    expect(c[0].b.pieceId).toBe('face');
    expect(c[0].b.from.y).toBeCloseTo(69.5325, 3);
  });

  it('no pull channel: 1" + 1.5" = 2.5" from the tip, as before', () => {
    expect(closures({ ...card, pull_channel_depth: 0 })[0].a.from.y).toBeCloseTo(63.5, 3);
    expect(closures({ ...card, retention: 'flap_snap' })[0].a.from.y).toBeCloseTo(63.5, 3);
  });

  it('no lid, no closure seam; the folded-T keeps its single lid closure', () => {
    expect(closures({ ...card, retention: 'open_top_bungee' }).length).toBe(0);
    const t: MagPouchInputs = { ...card, construction: 'folded_t', cell_count: 1 };
    expect(oneDeepFoldSeams(resolveMagPouch(t)).filter((s) => s.label === 'lid closure').length).toBe(1);
  });
});

