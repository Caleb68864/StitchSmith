/**
 * Small drawing helpers shared by the pouch engine's constructions and components:
 * straight-edge paths, cut rectangles, hem folds, strip pieces and inch text.
 * `construction/pleatedCard.ts` and `construction/stackedCells.ts` re-export them,
 * so existing imports keep working.
 */
import type { Piece } from '../pattern-engine/graph/Piece.js';
import type { Path } from '../pattern-engine/graph/Path.js';
import type { Edge, EdgeId } from '../pattern-engine/graph/Edge.js';
import { makeEdgeIdGen } from '../pattern-engine/graph/Edge.js';
import { hemLines } from '../pattern-engine/primitives/hem.js';
import type { Hem } from '../pattern-engine/primitives/hem.js';

const IN = 25.4;

export function hemFold(
  eid: () => EdgeId,
  hem: Hem | null,
  finished: { x: number; y: number }[],
  outward: { x: number; y: number },
  id: string,
  label?: string,
): Path {
  if (!hem || hem.depth === 0) {
    const [a, b] = finished;
    return line(eid, 'fold', id, a.x, a.y, b.x, b.y, label);
  }
  // hemLines also allocates a mark path. The card intentionally omits that mark,
  // so give the primitive a private generator and allocate IDs only for the
  // retained fold; this preserves the card's historical downstream edge IDs.
  const fold = hemLines({ hem, finished, outward, idPrefix: id, eid: makeEdgeIdGen(`${id}-primitive`) })
    .paths.find((path) => path.edges[0]?.role === 'fold');
  if (!fold) return line(eid, 'fold', id, finished[0].x, finished[0].y, finished[1].x, finished[1].y, label);
  return {
    ...fold,
    id,
    label,
    edges: fold.edges.map((edge) => ({ ...edge, id: eid() })),
  };
}

export function fmtIn(mm: number): string {
  return (mm / IN).toFixed(2).replace(/\.?0+$/, '');
}
export function fmtMm(mm: number): string {
  return String(Math.round(mm * 10) / 10);
}
export function dim(mm: number): string {
  return `${fmtMm(mm)} mm (${fmtIn(mm)}")`;
}

export function rectCut(
  eid: () => EdgeId,
  w: number,
  h: number,
): { path: Path; ids: EdgeId[] } {
  const e = (sx: number, sy: number, ex: number, ey: number): Edge =>
    ({ kind: 'straight', id: eid(), role: 'cut', start: { x: sx, y: sy }, end: { x: ex, y: ey } });
  const edges = [e(0, 0, w, 0), e(w, 0, w, h), e(w, h, 0, h), e(0, h, 0, 0)];
  return { path: { id: 'outline', closed: true, edges }, ids: edges.map((x) => x.id) };
}

export function line(
  eid: () => EdgeId,
  role: Edge['role'],
  id: string,
  sx: number, sy: number, ex: number, ey: number,
  label?: string,
): Path {
  return {
    id,
    closed: false,
    label,
    edges: [{ kind: 'straight', id: eid(), role, start: { x: sx, y: sy }, end: { x: ex, y: ey } }],
  };
}

export function notchTick(eid: () => EdgeId, id: string, x: number, y: number, len: number): Path {
  return line(eid, 'notch', id, x, y, x, y + len);
}

export function seg(eid: () => EdgeId, role: Edge['role'], sx: number, sy: number, ex: number, ey: number): Edge {
  return { kind: 'straight', id: eid(), role, start: { x: sx, y: sy }, end: { x: ex, y: ey } };
}
export function rect(eid: () => EdgeId, id: string, w: number, h: number): Path {
  return { id, closed: true, edges: [seg(eid, 'cut', 0, 0, w, 0), seg(eid, 'cut', w, 0, w, h), seg(eid, 'cut', w, h, 0, h), seg(eid, 'cut', 0, h, 0, 0)] };
}
export function saRecord(path: Path, sa: number): Record<EdgeId, number> {
  const out: Record<EdgeId, number> = {};
  for (const e of path.edges) out[e.id] = sa;
  return out;
}
export function strip(id: string, name: string, w: number, h: number, quantity: number, materialId: string, label: string): Piece {
  const eid = makeEdgeIdGen(id);
  const outline = rect(eid, `${id}-outline`, w, h);
  return { id, name, mirror: false, quantity, materialId, paths: [outline], seamAllowances: saRecord(outline, 0), annotations: [{ kind: 'label', label }] };
}
