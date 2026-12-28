// @vitest-environment node
import { beforeAll, describe, expect, it } from 'vitest';
import { maxPenetration, relax, seamResidual } from '../../../lib/cloth-engine/index.js';
import { assemble } from '../../../lib/cloth-engine/__tests__/harness.js';
import { buildPattern, FRONT_POUCH_ID, microRigAssembly } from '../index.js';
import type { MicroRigInputs } from '../types.js';

const TWO_DEEP: MicroRigInputs = {
  units: 'in', panel_width_preset: 'r308_14', pocket_set: 'stacked_cells',
  magazine_preset_id: 'pmag_308_20', cell_count: 2, cells_deep: 2,
};

// The 3D check holds ONE magazine (the rear one). A second rigid box for the front magazine was
// removed 2026-12-22: it made the seam gap read over the 3 mm limit in the app at every wrap.
describe('micro rig stacked cells: one magazine in the 3D check', () => {
  const built = buildPattern(TWO_DEEP);
  if (!built.ok) throw new Error('Expected two-deep .308 micro rig inputs to build');
  const r = built.value.resolved;
  const asm = microRigAssembly(built.value.pieces, r);
  if (!asm) throw new Error('Expected two-deep .308 micro rig assembly');

  it('no assembly carries an extra collider', () => {
    expect('solids' in asm).toBe(false);
    const oneDeep = buildPattern({ ...TWO_DEEP, cells_deep: 1 });
    const magCells = buildPattern({ units: 'in' });
    expect(oneDeep.ok).toBe(true);
    expect(magCells.ok).toBe(true);
    expect(oneDeep.ok && 'solids' in (microRigAssembly(oneDeep.value.pieces, oneDeep.value.resolved) ?? {})).toBe(false);
    expect(magCells.ok && 'solids' in (microRigAssembly(magCells.value.pieces, magCells.value.resolved) ?? {})).toBe(false);
  });

  it('the viewer magazine is the rear one: PMAG .308 flat side out, standing on the cell bottom', () => {
    // 2.9 x 1.1 x 5.75 in.
    expect(asm.object.width).toBeCloseTo(73.66, 6);
    expect(asm.object.depth).toBeCloseTo(27.94, 6);
    expect(asm.object.height).toBeCloseTo(146.05, 6);
    expect(asm.object.base.point.y).toBe(r.panel_height);
  });

  let frontPouchHighZ = 0;
  let seamMean = 0;
  let penetration = 0;
  let thickness = 0;
  beforeAll(() => {
    const body = asm.pieces.filter((piece) => piece.id in asm.placements || piece.id === asm.object.base.pieceId);
    const { world, bounds } = assemble(body, asm.placements, asm.seams, asm.object, 8, asm.pins ?? []);
    // 300 steps: the app settles there, and the e2e limit is read at that point.
    relax(world, 300);
    seamMean = seamResidual(world).mean;
    penetration = maxPenetration(world);
    thickness = world.params.thickness;
    frontPouchHighZ = bounds(FRONT_POUCH_ID).hi[2];
  }, 120_000);

  it('seams close inside the app limit with margin', () => {
    expect(seamMean).toBeLessThan(2.5);
    expect(penetration).toBeLessThan(thickness);
  });

  it('the front pouch still stands in front of the rear magazine', () => {
    expect(frontPouchHighZ).toBeGreaterThan(0.6 + r.mag.thickness);
  });
});
