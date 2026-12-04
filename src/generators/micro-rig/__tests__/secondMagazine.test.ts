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

describe('micro rig second magazine', () => {
  const built = buildPattern(TWO_DEEP);
  if (!built.ok) throw new Error('Expected two-deep .308 micro rig inputs to build');
  const r = built.value.resolved;
  const asm = microRigAssembly(built.value.pieces, r);
  if (!asm) throw new Error('Expected two-deep .308 micro rig assembly');
  const box = asm.solids?.[0];

  it('test_01_two_deep_has_one_extra_box', () => {
    expect(asm.solids).toHaveLength(1);
    expect(box?.kind).toBe('box');
  });

  it('test_02_box_size_is_the_magazine', () => {
    expect(box?.kind).toBe('box');
    if (box?.kind !== 'box') return;
    expect(box.half[0]).toBeCloseTo(r.mag.width / 2, 6);
    expect(box.half[1]).toBeCloseTo(r.mag.height / 2, 6);
    expect(box.half[2]).toBeCloseTo(r.mag.thickness / 2, 6);
  });

  it('test_03_box_x_matches_first_object', () => {
    expect(box?.kind).toBe('box');
    if (box?.kind !== 'box') return;
    expect(box.center[0]).toBe(asm.object.base.point.x);
  });

  it('test_04_box_y_matches_first_object', () => {
    expect(box?.kind).toBe('box');
    if (box?.kind !== 'box') return;
    expect(box.center[1]).toBe(-asm.object.base.point.y + r.mag.height / 2 + asm.object.lift);
  });

  it('test_05_front_face_at_stack_depth', () => {
    expect(box?.kind).toBe('box');
    if (box?.kind !== 'box') return;
    expect(box.center[2] + box.half[2]).toBeCloseTo(0.6 + r.stack_depth, 6);
    expect(box.center[2] - box.half[2]).toBeGreaterThanOrEqual(0.6 + r.mag.thickness);
  });

  it('test_06_one_deep_and_mag_cells_have_no_solids', () => {
    const oneDeep = buildPattern({ ...TWO_DEEP, cells_deep: 1 });
    const magCells = buildPattern({ units: 'in' });
    expect(oneDeep.ok && microRigAssembly(oneDeep.value.pieces, oneDeep.value.resolved)?.solids).toBeUndefined();
    expect(magCells.ok && microRigAssembly(magCells.value.pieces, magCells.value.resolved)?.solids).toBeUndefined();
  });

  let frontPouchHighZ = 0;
  let seamMean = 0;
  let penetration = 0;
  let thickness = 0;
  beforeAll(() => {
    const body = asm.pieces.filter((piece) => piece.id in asm.placements || piece.id === asm.object.base.pieceId);
    const { world, bounds } = assemble(body, asm.placements, asm.seams, asm.object, 8, asm.pins ?? [], undefined, asm.solids ?? []);
    relax(world, 400);
    seamMean = seamResidual(world).mean;
    penetration = maxPenetration(world);
    thickness = world.params.thickness;
    frontPouchHighZ = bounds(FRONT_POUCH_ID).hi[2];
  }, 120_000);

  it('test_07_seams_close_with_two_magazines', () => {
    expect(seamMean).toBeLessThan(3);
    expect(penetration).toBeLessThan(thickness);
  });

  it('test_08_front_pouch_stands_round_the_second_magazine', () => {
    expect(frontPouchHighZ).toBeGreaterThanOrEqual(0.6 + r.stack_depth);
  });
});
