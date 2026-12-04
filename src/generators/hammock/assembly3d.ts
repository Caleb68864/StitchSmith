/** A cloth-only lay check for one hammock body gathered onto two hang points. */
import type { Piece } from '../../lib/pattern-engine/graph/Piece.js';
import type { Point } from '../../lib/pattern-engine/graph/Point.js';
import { makeEdgeIdGen, type Edge } from '../../lib/pattern-engine/graph/Edge.js';
import type { Path } from '../../lib/pattern-engine/graph/Path.js';
import type { PiecePlacement } from '../../lib/fold-engine/index.js';
import type { PinSpec, SeamSpec, Solid, Vec3 } from '../../lib/cloth-engine/index.js';
import type { ResolvedInputs } from './types.js';
import { BODY_ID, bodyGeometry } from './buildPattern.js';

export const HANG_A_ID = 'hammock-hang-a';
export const HANG_B_ID = 'hammock-hang-b';

export interface HammockAssembly {
  pieces: Piece[];
  placements: Record<string, PiecePlacement>;
  seams: SeamSpec[];
  pins: PinSpec[];
  solids: Solid[];
  gravity: Vec3;
  report: string[];
}

const IN = 25.4;
const fmtIn = (mm: number) => (mm / IN).toFixed(1);
const seg = (eid: () => string, a: Point, b: Point): Edge => ({ kind: 'straight', id: eid() as never, role: 'cut', start: a, end: b });

function hangPoint(id: string): Piece {
  const eid = makeEdgeIdGen(id) as unknown as () => string;
  const p = [{ x: 0, y: 0 }, { x: 60, y: 0 }, { x: 60, y: 60 }, { x: 0, y: 60 }];
  const outline: Path = { id: `${id}-outline`, closed: true, edges: p.map((point, i) => seg(eid, point, p[(i + 1) % p.length])) };
  return { id, name: 'Gathered hang point (3D only)', mirror: false, quantity: 1, paths: [outline], seamAllowances: Object.fromEntries(outline.edges.map((edge) => [edge.id, 0])) as never, annotations: [] };
}

export function hammockAssembly(pieces: Piece[], r: ResolvedInputs): HammockAssembly | null {
  if (r.join_widths) return null;
  const body = pieces.find((piece) => piece.id === BODY_ID);
  if (!body) return null;
  const g = bodyGeometry(r);
  if (Math.abs((g.endX[1] - g.endX[0]) - r.length) > 1e-6) return null;
  const xA = g.endX[0] + (r.length - r.ridgeline_length) / 2;
  const xB = xA + r.ridgeline_length;
  const a = hangPoint(HANG_A_ID), b = hangPoint(HANG_B_ID);
  const placements: Record<string, PiecePlacement> = {
    [BODY_ID]: { rx: -90, keep: true, dz: -r.cut_width / 2 },
    [HANG_A_ID]: { rx: -90, keep: true, dx: xA - 30, dz: -30 },
    [HANG_B_ID]: { rx: -90, keep: true, dx: xB - 30, dz: -30 },
  };
  const seams: SeamSpec[] = [
    { label: 'Gathered end A', a: { pieceId: BODY_ID, from: { x: g.endX[0], y: 0 }, to: { x: g.endX[0], y: g.cutWidth } }, b: { pieceId: HANG_A_ID, from: { x: 60, y: 0 }, to: { x: 60, y: 60 } } },
    { label: 'Gathered end B', a: { pieceId: BODY_ID, from: { x: g.endX[1], y: 0 }, to: { x: g.endX[1], y: g.cutWidth } }, b: { pieceId: HANG_B_ID, from: { x: 0, y: 0 }, to: { x: 0, y: 60 } } },
  ];
  const pins: PinSpec[] = [HANG_A_ID, HANG_B_ID].map((pieceId) => ({ pieceId, rect: { x0: -1, y0: -1, x1: 61, y1: 61 } }));
  const report = [
    `One hammock body hangs from two points ${fmtIn(r.ridgeline_length)}" apart; the structural ridgeline is ${r.ridgeline_pct.toFixed(0)}% of the length, with both ends gathered to a point.`,
    'This check shows the lay and sag only: no occupant, suspension or ridgeline cord is drawn.',
  ];
  if (r.bug_net) report.push('The bug net is not drawn.');
  if (r.layers === 2) report.push('One layer is drawn for the two.');
  return { pieces: [body, a, b], placements, seams, pins, solids: [], gravity: [0, -0.01, 0], report };
}
