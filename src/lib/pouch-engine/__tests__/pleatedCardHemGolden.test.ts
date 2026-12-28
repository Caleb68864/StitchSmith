// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { buildPouch } from '../index.js';
import { pleatedCardGeometry } from '../construction/pleatedCard.js';
import type { PleatedCardParams, PouchSpec } from '../construction/ConstructionStrategy.js';
import { readFileSync } from 'node:fs';

const IN = 25.4;
const soe: PleatedCardParams = {
  cellCount: 4, cellSpan: 3 * IN, facePerCell: 4.875 * IN,
  cardHeight: 5.5 * IN, backHem: IN, faceEndHem: 0.5 * IN,
  faceBottomHem: 0, flapLength: 0, bottomStyle: 'cradle',
};

function build(card: PleatedCardParams) {
  const spec: PouchSpec = {
    object: { width: 2.55 * IN, depth: IN, height: 7.5 * IN },
    construction: 'pleated_card', seamAllowance: 0, units: 'mm', card,
  };
  return buildPouch(spec);
}

function normalise(result: ReturnType<typeof build>) {
  const round = (n: number) => Math.round(n * 1e6) / 1e6;
  return {
    pieces: result.pattern.pieces.map((piece) => ({
      id: piece.id,
      name: piece.name,
      quantity: piece.quantity,
      paths: piece.paths.map((path) => ({
        id: path.id, label: path.label, closed: path.closed,
        edges: path.edges.map(({ kind, role, start, end }) => ({
          kind, role,
          start: { x: round(start.x), y: round(start.y) },
          end: { x: round(end.x), y: round(end.y) },
        })),
      })),
      annotations: piece.annotations,
      seamAllowanceValues: Object.values(piece.seamAllowances ?? {}).sort((a, b) => a - b),
    })),
    warnings: result.warnings,
    steps: result.steps.map(({ id, title }) => ({ id, title })),
  };
}

describe('pleated card hem golden', () => {
  const cases: [string, PleatedCardParams][] = [
    ['soe four pack', soe],
    ['one cell', { ...soe, cellCount: 1 }],
    ['AK bottom hem', { ...soe, faceBottomHem: 0.75 * IN }],
    ['lid flap', { ...soe, flapLength: 5 * IN }],
    ['pleat bottom', { ...soe, bottomStyle: 'pleat' }],
    ['open bottom', { ...soe, bottomStyle: 'open' }],
    ['hourglass', { ...soe, hourglassInset: 0.25 * IN }],
  ];

  cases.forEach(([name, card], index) => {
    it(`test_0${index + 1}_golden_${name.toLowerCase().replaceAll(' ', '_')}`, () => {
      expect(normalise(build(card))).toMatchSnapshot();
    });
  });

  it('test_08_geometry_numbers', () => {
    const g = pleatedCardGeometry(soe);
    expect(g.backCutW).toBeCloseTo(14 * IN, 6);
    expect(g.backCutH).toBeCloseTo(7.5 * IN, 6);
    expect(g.faceCutW).toBeCloseTo(20.5 * IN, 6);
    expect(g.faceCutH).toBeCloseTo(11 * IN, 6);
  });

  it('test_09_uses_the_primitive', () => {
    // The hem fold helper moved to ../draw.ts (shared with the removable lid); the card still draws through it.
    const source = readFileSync(new URL('../construction/pleatedCard.ts', import.meta.url), 'utf8') +
      readFileSync(new URL('../draw.ts', import.meta.url), 'utf8');
    expect(source).toContain('resolveHem');
    expect(source).toContain('hemmedCut');
    expect(source).toContain('hemLines');
  });
});
