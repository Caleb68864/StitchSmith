// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { pleatedCardStacks } from '../../../lib/pouch-engine/construction/pleatedCard.js';
import { layerBudget, stackTotal } from '../../../lib/pattern-engine/seams/stack.js';
import { buildPattern, microRigStacks, FACE_ID, PANEL_FRONT_ID, resolveInputs } from '../index.js';

describe('micro rig layer budget', () => {
  it('test_01_stacks_empty_unless_mag_cells', () => {
    expect(microRigStacks(resolveInputs({ units: 'in', pocket_set: 'stacked_cells' }))).toEqual([]);
    expect(microRigStacks(resolveInputs({ units: 'in', pocket_set: 'blank_pals' }))).toEqual([]);
  });

  it('test_02_stacks_match_the_card_model', () => {
    const resolved = resolveInputs({ units: 'in', cell_count: 4 });
    const actual = microRigStacks(resolved);
    const expected = pleatedCardStacks({
      cellCount: resolved.cell_count,
      cellSpan: resolved.cell_span,
      facePerCell: resolved.face_per_cell,
      cardHeight: resolved.cell_height,
      backHem: 25.4,
      faceEndHem: 12.7,
      faceBottomHem: 0,
      flapLength: 0,
      bottomStyle: 'cradle',
    });
    expect(actual).toEqual(expected);
    const budget = layerBudget(actual);
    const totals = Object.fromEntries(budget.seams.map((s) => [s.seam, stackTotal(actual.find((x) => x.seam === s.seam)!)]));
    expect(totals['each cell division']).toBe(3);
    expect(totals['the outer sides']).toBe(6);
    expect(totals['the bottom']).toBe(6);
  });

  it('test_03_one_cell_has_no_division_stack', () => {
    expect(microRigStacks(resolveInputs({ units: 'in', cell_count: 1 })).some((s) => s.seam === 'each cell division')).toBe(false);
  });

  it('test_04_info_note_on_defaults', () => {
    const b = buildPattern({ units: 'in' });
    expect(b.ok).toBe(true);
    if (!b.ok) return;
    const warnings = b.value.warnings.filter((w) => w.id === 'layer-budget');
    expect(warnings).toHaveLength(1);
    expect(warnings[0].severity).toBe('info');
    expect(warnings[0].message).toMatch(/at or under 8/);
  });

  it('test_05_absent_for_other_pocket_sets', () => {
    for (const pocket_set of ['stacked_cells', 'blank_pals'] as const) {
      const b = buildPattern({ units: 'in', pocket_set });
      expect(b.ok).toBe(true);
      if (b.ok) expect(b.value.warnings.some((w) => w.id === 'layer-budget')).toBe(false);
    }
  });

  it('test_06_pattern_unchanged', () => {
    const b = buildPattern({ units: 'in', cell_count: 4 });
    expect(b.ok).toBe(true);
    if (!b.ok) return;
    const outlineCorners = (id: string) => {
      const piece = b.value.pieces.find((p) => p.id === id)!;
      return piece.paths.find((p) => p.closed)!.edges.map((e) => e.start);
    };
    expect(outlineCorners(FACE_ID)).toEqual([
      { x: 0, y: 0 }, { x: 519.43, y: 0 }, { x: 519.43, y: 304.79999999999995 }, { x: 0, y: 304.79999999999995 },
    ]);
    expect(outlineCorners(PANEL_FRONT_ID)).toEqual([
      { x: 0, y: 0 }, { x: 330.2, y: 0 }, { x: 330.2, y: 177.79999999999998 }, { x: 0, y: 177.79999999999998 },
    ]);
  });
});
