// @vitest-environment node
import { beforeAll, describe, expect, it } from 'vitest';
import { buildPattern, quiltAssembly, SHELL_ID, LINER_ID, SLEEPER_HEIGHT_MM, sleeperBlock } from '../index.js';
import { makeDefaultQuiltProject } from '../../../state/useQuiltProject.js';
import { assemble } from '../../../lib/cloth-engine/__tests__/harness.js';
import { expectViewerMatchesHarness } from '../../../components/shared/__tests__/viewerAgreement.js';
import { relax, seamResidual, stretchReport, maxPenetration } from '../../../lib/cloth-engine/index.js';

const DEF = makeDefaultQuiltProject().inputs;
const build = (inputs: typeof DEF) => { const b = buildPattern(inputs); if (!b.ok) throw new Error(JSON.stringify(b.errors)); return b.value; };
let built: ReturnType<typeof build>, asm: NonNullable<ReturnType<typeof quiltAssembly>>;
let world: ReturnType<typeof assemble>['world'];
let bounds: ReturnType<typeof assemble>['bounds'];

beforeAll(() => {
  built = build(DEF);
  const result = quiltAssembly(built.pieces, built.resolved);
  if (!result) throw new Error('default quilt did not assemble');
  asm = result;
  const run = assemble(asm.pieces, asm.placements, asm.seams, null, 40, asm.pins, asm.gravity, asm.solids);
  world = run.world;
  bounds = run.bounds;
  relax(world, 560);
}, 120_000);

describe('top quilt drape assembly', () => {
  it('test_01_assembles_defaults', () => {
    expect(asm.pieces.map((p) => p.id)).toEqual([SHELL_ID, LINER_ID]);
    expect(asm.solids).toHaveLength(1);
    expect(asm.solids[0].kind).toBe('box');
    expect(asm.seams).toHaveLength(4);
    expectViewerMatchesHarness(asm.pieces, asm.placements);
  });

  it('test_02_underquilt_and_joined_are_null', () => {
    expect(quiltAssembly(built.pieces, { ...built.resolved, kind: 'underquilt' })).toBeNull();
    expect(quiltAssembly(built.pieces, { ...built.resolved, join_widths: true })).toBeNull();
  });

  it('test_03_build_output_unchanged', () => {
    const again = build(DEF);
    const ids = again.pieces.map((p) => p.id);
    quiltAssembly(again.pieces, again.resolved);
    expect(again.pieces.map((p) => p.id)).toEqual(ids);
    expect(again.pieces).toHaveLength(built.pieces.length);
  });

  it('test_04_sleeper_block_from_inputs', () => {
    const block = sleeperBlock(built.resolved);
    expect(block).toEqual({ width: built.resolved.pad_width, length: built.resolved.length, height: SLEEPER_HEIGHT_MM });
    const solid = asm.solids[0];
    if (solid.kind !== 'box') throw new Error('expected box');
    expect(solid.half).toEqual([block.width / 2, block.height / 2, block.length / 2]);
  });

  it('test_05_seams_close', () => expect(seamResidual(world).mean).toBeLessThan(3), 120_000);
  it('test_06_stretch_and_penetration', () => {
    expect(stretchReport(world, 0.99).value).toBeLessThan(0.05);
    expect(maxPenetration(world)).toBeLessThan(world.params.thickness);
  }, 120_000);
  it('test_07_draped_over_the_block', () => {
    const shell = bounds(SHELL_ID);
    expect(shell.lo[1]).toBeLessThan(SLEEPER_HEIGHT_MM - 50);
    expect(shell.hi[1]).toBeGreaterThan(SLEEPER_HEIGHT_MM);
  }, 120_000);
  it('test_08_symmetric_about_the_centre_line', () => {
    const shell = bounds(SHELL_ID);
    expect(Math.abs(shell.hi[0] + shell.lo[0])).toBeLessThan(built.resolved.shell_cut_width * 0.05);
  }, 120_000);

  it('test_09_other_constructions', () => {
    const variants = [
      { construction: 'sewn_through' as const },
      { footbox: 'zip' as const },
      { neck: 'drawcord' as const },
    ];
    for (const change of variants) {
      const value = build({ ...DEF, ...change });
      const a = quiltAssembly(value.pieces, value.resolved);
      expect(a).not.toBeNull();
      if (!a) continue;
      const v = assemble(a.pieces, a.placements, a.seams, null, 40, a.pins, a.gravity, a.solids);
      relax(v.world, 560);
      expect(seamResidual(v.world).mean).toBeLessThan(3);
    }
  }, 120_000);
});
