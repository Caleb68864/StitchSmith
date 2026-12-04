import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildPattern } from '../buildPattern.js';
import { resolveInputs } from '../inputs.js';
import type { OrganizerInputs } from '../types.js';

function normalise(inputs: OrganizerInputs) {
  const result = buildPattern(inputs);
  if (!result.ok) throw new Error(`build failed: ${JSON.stringify(result.errors)}`);
  const resolved = resolveInputs(inputs);
  const numericInputs = Object.fromEntries(Object.entries(resolved)
    .filter((entry): entry is [string, number] => typeof entry[1] === 'number')
    .map(([key, value]) => [key, Number(value.toFixed(6))]));
  return {
    resolved: numericInputs,
    pieces: result.value.pieces.map((piece) => ({
      id: piece.id, name: piece.name, quantity: piece.quantity,
      paths: piece.paths.map((path) => ({
        id: path.id, label: path.label, closed: path.closed,
        edges: path.edges.map(({ kind, role, start, end }) => ({
          kind, role,
          start: { x: Number(start.x.toFixed(6)), y: Number(start.y.toFixed(6)) },
          end: { x: Number(end.x.toFixed(6)), y: Number(end.y.toFixed(6)) },
        })),
      })),
      seamAllowanceValues: Object.values(piece.seamAllowances ?? {}).sort((a, b) => a - b),
    })),
  };
}

describe('organizer hem golden output', () => {
  it('test_01_golden_default: preserves default output', () => expect(normalise({ units: 'in' })).toMatchSnapshot());
  it('test_02_golden_bifold: preserves bifold output', () => expect(normalise({ units: 'in', bifold: true })).toMatchSnapshot());
  it('test_03_golden_production_mode: preserves production hems', () => expect(normalise({ units: 'in', production_mode: true })).toMatchSnapshot());
  it('test_04_golden_custom_hems_in: preserves custom inch hems', () => expect(normalise({ units: 'in', body_hem: 0.75, panel_hem: 0.5 })).toMatchSnapshot());
  it('test_05_golden_custom_hems_mm: preserves custom millimetre hems', () => expect(normalise({ units: 'mm', body_hem: 20, panel_hem: 8 })).toMatchSnapshot());
  it('test_06_resolve_never_throws: handles invalid hem depths with finite cuts', () => {
    for (const inputs of [{ body_hem: -1 }, { body_hem: NaN }, { panel_hem: Infinity }]) {
      expect(() => resolveInputs(inputs)).not.toThrow();
      const resolved = resolveInputs(inputs);
      expect(Number.isFinite(resolved.body_cut_length)).toBe(true);
      expect(Number.isFinite(resolved.panel_cut_height)).toBe(true);
    }
    expect(resolveInputs({ body_hem: -1 }).body_cut_length).toBe(203.2);
    expect(resolveInputs({ body_hem: NaN }).body_cut_length).toBe(304.8);
    expect(resolveInputs({ panel_hem: Infinity }).panel_cut_height).toBe(133.35);
  });
  it('test_07_uses_the_primitive: imports hem helpers', () => {
    expect(readFileSync(resolve(process.cwd(), 'src/generators/organizer/inputs.ts'), 'utf8')).toContain('resolveHem');
    expect(readFileSync(resolve(process.cwd(), 'src/generators/organizer/inputs.ts'), 'utf8')).toContain('hemmedCut');
    expect(readFileSync(resolve(process.cwd(), 'src/generators/organizer/buildPattern.ts'), 'utf8')).toContain('hemLines');
  });
});
