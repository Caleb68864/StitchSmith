// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { bboxFromPiece } from '../../pattern-engine/geometry/bbox.js';
import { stackTotal } from '../../pattern-engine/seams/stack.js';
import {
  buildStackedCellPieces, buildStackedBackPanel, stackedBackGeometry, stackedCardStacks, stackedCellAssembly,
} from '../construction/index.js';
import type { StackedCellPieceParams } from '../construction/index.js';

const IN = 25.4;
const P: StackedCellPieceParams = {
  cellCount: 2, cellsDeep: 2, rearCellWidth: 3.4 * IN, frontCellMark: 3.9 * IN, wrapAllowance: 0.5 * IN,
  pouchHeight: 3.7375 * IN, stackDepth: 2.325 * IN, cradleWidth: 2 * IN, cradleLength: 4.325 * IN, cradleDrop: 0,
  splitPull: false, pullTabLength: 3.5 * IN, pullTabCount: 4, cordCount: 4,
};
const size = (id: string, ps = buildStackedCellPieces(P)) => {
  const piece = ps.find((x) => x.id === id)!;
  const b = bboxFromPiece(piece);
  return { piece, w: (b.maxX - b.minX) / IN, h: (b.maxY - b.minY) / IN };
};

describe('buildStackedCellPieces', () => {
  const ps = buildStackedCellPieces(P);
  it('piece ids in order', () => {
    expect(ps.map((p) => p.id)).toEqual(['stack-rear-pouch', 'stack-front-pouch', 'stack-divider', 'stack-bridge', 'stack-cradle', 'stack-pull-tab', 'stack-bungee', 'stack-cell-velcro']);
  });
  it('sizes and quantities', () => {
    const cases: [string, number, number | null, number][] = [
      ['stack-rear-pouch', 7.8, 7.475, 1], ['stack-front-pouch', 4.9, 8.475, 2], ['stack-divider', 6.8, 7.475, 1],
      ['stack-bridge', 6.8, 1, 1], ['stack-cradle', 4.325, 2, 2], ['stack-pull-tab', 3.5, 1, 4],
      ['stack-bungee', 18.125, null, 4], ['stack-cell-velcro', 2, 6.35375, 4],
    ];
    for (const [id, w, h, q] of cases) {
      const s = size(id, ps);
      expect(s.w).toBeCloseTo(w, 4);
      if (h !== null) expect(s.h).toBeCloseTo(h, 4);
      expect(s.piece.quantity).toBe(q);
    }
  });
  it('rear pouch division is a stitch edge at 3.9 in', () => {
    const rear = ps.find((p) => p.id === 'stack-rear-pouch')!;
    const divs = rear.paths.filter((p) => p.id === 'stack-rear-pouch-division-1');
    expect(divs).toHaveLength(1);
    expect(divs[0].edges[0].role).toBe('stitch');
    expect(divs[0].edges[0].start.x / IN).toBeCloseTo(3.9, 4);
  });
  it('every outline edge carries an explicit 0 allowance', () => {
    for (const p of ps) {
      const outline = p.paths.find((x) => x.id.endsWith('-outline'))!;
      for (const e of outline.edges) expect(p.seamAllowances![e.id]).toBe(0);
    }
  });
  it('sets: 2 doubles every quantity', () => {
    const two = buildStackedCellPieces({ ...P, sets: 2 });
    two.forEach((p, i) => expect(p.quantity).toBe(ps[i].quantity * 2));
  });
  it('bungee: false drops the bungee parts and the pull mark', () => {
    const b = buildStackedCellPieces({ ...P, bungee: false });
    expect(b.map((p) => p.id)).toEqual(['stack-rear-pouch', 'stack-front-pouch', 'stack-divider', 'stack-cradle', 'stack-cell-velcro']);
    expect(b[1].paths.some((x) => x.id.endsWith('-pull'))).toBe(false);
  });
  it('cellVelcro: false drops the strip and its lines', () => {
    const v = buildStackedCellPieces({ ...P, cellVelcro: false });
    expect(v.some((p) => p.id === 'stack-cell-velcro')).toBe(false);
    expect(v.find((p) => p.id === 'stack-rear-pouch')!.paths.some((x) => x.id.includes('-velcro-'))).toBe(false);
  });
  it('one deep has no front pouch, divider or bridge', () => {
    const o = buildStackedCellPieces({ ...P, cellsDeep: 1 }).map((p) => p.id);
    for (const id of ['stack-front-pouch', 'stack-divider', 'stack-bridge']) expect(o).not.toContain(id);
  });
});

describe('stacked back panel', () => {
  const bp = { cellCount: 2, rearCellWidth: 3.4 * IN, pouchHeight: 3.7375 * IN, heightAbovePouch: 1 * IN, backHem: 1 * IN };
  it('geometry', () => {
    const g = stackedBackGeometry(bp);
    expect(g.finishedW / IN).toBeCloseTo(6.8, 4);
    expect(g.finishedH / IN).toBeCloseTo(4.7375, 4);
    expect(g.cutW / IN).toBeCloseTo(8.8, 4);
    expect(g.cutH / IN).toBeCloseTo(6.7375, 4);
    expect(g.x0 / IN).toBeCloseTo(1, 4);
    expect(g.mouthY / IN).toBeCloseTo(2, 4);
    expect(g.bottomY / IN).toBeCloseTo(5.7375, 4);
  });
  it('piece', () => {
    const piece = buildStackedBackPanel(bp);
    expect(piece.id).toBe('back');
    const b = bboxFromPiece(piece);
    expect((b.maxX - b.minX) / IN).toBeCloseTo(8.8, 4);
    expect((b.maxY - b.minY) / IN).toBeCloseTo(6.7375, 4);
    const mouth = piece.paths.find((p) => p.id === 'pouch-mouth')!;
    expect(mouth.edges[0].role).toBe('notch');
    expect(mouth.edges[0].start.x / IN).toBeCloseTo(1, 4);
    expect(mouth.edges[0].start.y / IN).toBeCloseTo(2, 4);
    expect(mouth.edges[0].end.x / IN).toBeCloseTo(7.8, 4);
    expect(mouth.edges[0].end.y / IN).toBeCloseTo(2, 4);
    const div = piece.paths.find((p) => p.id === 'division-1')!.edges[0];
    expect(div.role).toBe('stitch');
    expect(div.start.x / IN).toBeCloseTo(4.4, 4);
    expect(div.start.y / IN).toBeCloseTo(2, 4);
    expect(div.end.x / IN).toBeCloseTo(4.4, 4);
    expect(div.end.y / IN).toBeCloseTo(5.7375, 4);
    const outline = piece.paths.find((p) => p.id === 'outline')!;
    expect(outline.edges).toHaveLength(4);
    for (const e of outline.edges) expect(piece.seamAllowances![e.id]).toBe(0);
    for (const id of ['hem-top', 'hem-bottom', 'hem-left', 'hem-right']) {
      expect(piece.paths.find((p) => p.id === id)?.edges[0].role).toBe('fold');
    }
  });
  it('one cell has no divisions', () => {
    const piece = buildStackedBackPanel({ ...bp, cellCount: 1 });
    expect(piece.paths.some((p) => p.id.startsWith('division-'))).toBe(false);
  });
});

describe('stacked back panel with a lid', () => {
  // .308: back above pouch 1", stack depth 2.325", exposed 2.0125", climb 1.0125", channel 1.5", lid 9.35".
  const lid = { length: 9.35 * IN, pullChannelDepth: 1.5 * IN, climb: 1.0125 * IN, depth: 2.325 * IN };
  const bp = { cellCount: 2, rearCellWidth: 3.4 * IN, pouchHeight: 3.7375 * IN, heightAbovePouch: 1 * IN, backHem: 1 * IN, lid };
  const lines = (piece: ReturnType<typeof buildStackedBackPanel>) => Object.fromEntries(piece.paths.filter((p) => /^(lid|pull)/.test(p.id)).map((p) => [p.id, p]));
  it('geometry moves down by the lid', () => {
    const g = stackedBackGeometry(bp);
    expect(g.cutH).toBeCloseTo(408.6225, 3);
    expect(g.mouthY).toBeCloseTo(288.29, 3);
    expect(g.bottomY).toBeCloseTo(383.2225, 3);
    expect(g.lidFoldY).toBeCloseTo(262.89, 3);
  });
  it('fold lines', () => {
    const piece = buildStackedBackPanel(bp);
    expect(piece.name).toBe('Back panel + lid (stacked cells)');
    const l = lines(piece);
    expect(l['pull-channel-fold'].edges[0].start.y).toBeCloseTo(63.5, 3);
    expect(l['lid-crease-front'].edges[0].start.y).toBeCloseTo(178.1175, 3);
    expect(l['lid-crease-top'].edges[0].start.y).toBeCloseTo(237.1725, 3);
    expect(l['lid-fold'].edges[0].start.y).toBeCloseTo(262.89, 3);
    expect(l['lid-fold'].label).toContain('(0°)');
    expect(l['lid-fold'].edges[0].end.x).toBeCloseTo(223.52, 3);
    expect(piece.paths.find((p) => p.id === 'pouch-mouth')!.edges[0].start.y).toBeCloseTo(288.29, 3);
    const div = piece.paths.find((p) => p.id === 'division-1')!.edges[0];
    expect(div.start.y).toBeCloseTo(288.29, 3);
    expect(div.end.y).toBeCloseTo(383.2225, 3);
    expect(div.start.x).toBeCloseTo(111.76, 3);
  });
  it('no climb: the lid fold is the corner and there is no top crease', () => {
    const piece = buildStackedBackPanel({ ...bp, lid: { length: 8.3375 * IN, pullChannelDepth: 1.5 * IN, climb: 0, depth: 2.325 * IN } });
    const l = lines(piece);
    expect(l['lid-crease-top']).toBeUndefined();
    expect(l['lid-fold'].label).toContain('(90°)');
    expect(l['lid-crease-front'].edges[0].start.y).toBeCloseTo(178.1175, 3);
  });
  it('no lid, or a zero-length lid, is the plain back', () => {
    const plain = { ...bp, lid: undefined };
    expect(stackedBackGeometry(plain).cutH / IN).toBeCloseTo(6.7375, 4);
    expect(stackedBackGeometry(plain).lidFoldY).toBeNull();
    const zero = buildStackedBackPanel({ ...bp, lid: { ...lid, length: 0 } });
    expect(zero.name).toBe('Back panel (stacked cells)');
    expect(zero.paths.some((p) => p.id.startsWith('lid-'))).toBe(false);
    expect(buildStackedBackPanel(plain).paths.some((p) => p.id.startsWith('lid-') || p.id === 'pull-channel-fold')).toBe(false);
  });
});

describe('stackedCardStacks', () => {
  it('totals', () => {
    const s = stackedCardStacks({ cellCount: 2, backHem: IN });
    expect(s.map((x) => x.seam)).toEqual(['each rear cell division', 'each front pouch side', 'the outer sides', 'the cradle ends']);
    expect(s.map(stackTotal)).toEqual([3, 9, 12, 5]);
  });
  it('extras', () => {
    const s = stackedCardStacks({ cellCount: 2, backHem: IN }, { atBack: [{ what: 'a', count: 2 }], atFront: [{ what: 'b', count: 1 }], atBottom: [{ what: 'c', count: 2 }] });
    expect(s.map(stackTotal)).toEqual([5, 12, 12, 7]);
  });
  it('one cell has no division stack', () => {
    expect(stackedCardStacks({ cellCount: 1, backHem: IN })).toHaveLength(3);
  });
});

describe('stackedCellAssembly', () => {
  const base = {
    host: { pieceId: 'back', x0: 25.4, cellTop: 50.8, cellBottom: 145.7325 }, cellCount: 2, rearCellWidth: 86.36,
    frontCellMark: 99.06, pouchHeight: 94.9325, stackDepth: 59.055, mag: { width: 73.66, thickness: 27.94, height: 146.05 },
  };
  it('two deep', () => {
    const a = stackedCellAssembly({ ...base, frontPouch: true });
    expect(a.rearSideSeams).toHaveLength(6);
    expect(a.rearBottomSeams).toHaveLength(2);
    expect(a.frontSeams).toHaveLength(3);
    for (const s of [...a.rearSideSeams, ...a.rearBottomSeams]) expect(s.b.pieceId).toBe('back');
    expect(a.object.base.pieceId).toBe('back');
    expect(a.object.base.point).toEqual({ x: 25.4 + 43.18, y: 145.7325 });
    // No collider for the front magazine (removed 2026-12-22).
    expect('solids' in a).toBe(false);
  });
  it('one deep', () => {
    const a = stackedCellAssembly({ ...base, frontPouch: false });
    expect(a.frontSeams).toEqual([]);
    expect(a.frontPlacement).toBeUndefined();
  });
});
