// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { buildPattern, hammockAssembly, BODY_ID, HANG_A_ID, HANG_B_ID } from '../index.js';
import type { HammockInputs } from '../types.js';
import { makeDefaultHammockProject } from '../../../state/useHammockProject.js';
import { assemble } from '../../../lib/cloth-engine/__tests__/harness.js';
import { expectViewerMatchesHarness } from '../../../components/shared/__tests__/viewerAgreement.js';
import { relax, seamResidual, stretchReport } from '../../../lib/cloth-engine/index.js';

const DEF: HammockInputs = makeDefaultHammockProject().inputs;
const built = (inputs: HammockInputs) => { const result = buildPattern(inputs); if (!result.ok) throw new Error(JSON.stringify(result.errors)); return result.value; };
const defaultBuild = built(DEF);
const defaultAsm = hammockAssembly(defaultBuild.pieces, defaultBuild.resolved)!;
const defaultsWorld = assemble(defaultAsm.pieces, defaultAsm.placements, defaultAsm.seams, null, 40, defaultAsm.pins, defaultAsm.gravity, defaultAsm.solids);
relax(defaultsWorld.world, 500);

function relaxed(inputs: HammockInputs) {
  const value = built(inputs);
  const asm = hammockAssembly(value.pieces, value.resolved)!;
  const world = assemble(asm.pieces, asm.placements, asm.seams, null, 40, asm.pins, asm.gravity, asm.solids);
  relax(world.world, 500);
  return { value, asm, ...world };
}

describe('hammock gathered-end 3D check', () => {
  it('test_01_assembles_defaults: adds two hang points around one body', () => {
    expect(defaultAsm).not.toBeNull();
    expect(defaultAsm.pieces.map((piece) => piece.id)).toEqual([BODY_ID, HANG_A_ID, HANG_B_ID]);
    for (const piece of defaultAsm.pieces) expect(defaultAsm.placements[piece.id]).toBeDefined();
    expect(defaultAsm.report.length).toBeGreaterThanOrEqual(2);
    expectViewerMatchesHarness(defaultAsm.pieces, defaultAsm.placements);
  });
  it('test_02_joined_widths_is_null: does not assemble a two-width body', () => {
    const value = built({ ...DEF, join_widths: true });
    expect(hammockAssembly(value.pieces, value.resolved)).toBeNull();
  });
  it('test_03_build_output_unchanged: leaves the build pattern pieces alone', () => {
    const value = built(DEF);
    const before = value.pieces.map((piece) => piece.id);
    hammockAssembly(value.pieces, value.resolved);
    expect(value.pieces.map((piece) => piece.id)).toEqual(before);
    expect(built(DEF).pieces.map((piece) => piece.id)).toEqual(before);
  });
  it('test_04_seams_close: both gathered end seams relax closed', () => {
    expect(seamResidual(defaultsWorld.world).mean).toBeLessThan(3);
  }, 120_000);
  it('test_05_stretch_bounded: p99 edge stretch stays bounded', () => {
    expect(stretchReport(defaultsWorld.world, 0.99).value).toBeLessThan(0.1);
  }, 120_000);
  it('test_06_hang_points_a_ridgeline_apart: pins hold the supports at their set spacing', () => {
    const a = defaultsWorld.bounds(HANG_A_ID), b = defaultsWorld.bounds(HANG_B_ID);
    const ax = (a.lo[0] + a.hi[0]) / 2, bx = (b.lo[0] + b.hi[0]) / 2;
    expect(Math.abs(Math.abs(bx - ax) - defaultBuild.resolved.ridgeline_length)).toBeLessThan(defaultBuild.resolved.ridgeline_length * 0.02);
  }, 120_000);
  it('test_07_body_sags_below_the_hang_points: body hangs below zero without collapsing', () => {
    const sag = -defaultsWorld.bounds(BODY_ID).lo[1];
    expect(sag).toBeGreaterThanOrEqual(30);
    expect(sag).toBeLessThanOrEqual(defaultBuild.resolved.length / 2);
  }, 120_000);
  it('test_08_whipped_ends: whipping ends also close', () => {
    const check = relaxed({ ...DEF, end_style: 'whipping' });
    expect(check.asm).not.toBeNull();
    expect(seamResidual(check.world).mean).toBeLessThan(3);
  }, 120_000);
  it('test_09_two_layers_and_net: explains the omitted net and single drawn layer', () => {
    const value = built({ ...DEF, layers: 2, bug_net: true });
    const asm = hammockAssembly(value.pieces, value.resolved)!;
    expect(asm.pieces.map((piece) => piece.id)).toEqual([BODY_ID, HANG_A_ID, HANG_B_ID]);
    expect(asm.report.join(' ')).toMatch(/net/i);
    expect(asm.report.join(' ')).toMatch(/layer/i);
  });
  it('test_10_ridgeline_sets_the_hang_distance: percentages set the two placement offsets', () => {
    for (const pct of [78, 88]) {
      const value = built({ ...DEF, ridgeline_pct: pct });
      const asm = hammockAssembly(value.pieces, value.resolved)!;
      expect(Math.abs((asm.placements[HANG_B_ID].dx ?? 0) - (asm.placements[HANG_A_ID].dx ?? 0))).toBeCloseTo(pct / 100 * value.resolved.length, 0);
    }
  });
});
