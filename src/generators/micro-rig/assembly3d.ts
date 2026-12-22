/**
 * 3D check for the micro rig: the front panel layer with the pleated face
 * sewn to it (divisions through both face layers, gathered bottom) round a
 * magazine standing in the first cell, and the back layer behind it. The
 * utility pocket and strips are not assembled.
 */
import type { Piece } from '../../lib/pattern-engine/graph/Piece.js';
import type { Point } from '../../lib/pattern-engine/graph/Point.js';
import type { PiecePlacement } from '../../lib/fold-engine/index.js';
import type { SeamSpec, PinSpec } from '../../lib/cloth-engine/index.js';
import { stackedCellAssembly, FRONT_POUCH_LAYER_GAP_MM } from '../../lib/pouch-engine/index.js';
import type { ResolvedInputs } from './types.js';
import { PANEL_FRONT_ID, PANEL_BACK_ID, FACE_ID, REAR_POUCH_ID, FRONT_POUCH_ID } from './buildPattern.js';

const IN = 25.4;

export { FRONT_POUCH_LAYER_GAP_MM };

export interface MicroRigAssembly {
  pieces: Piece[];
  object: { width: number; depth: number; height: number; label: string; lift: number; base: { pieceId: string; point: Point; direction: Point } };
  placements: Record<string, PiecePlacement>;
  seams: SeamSpec[];
  /** Held cloth. Stacked cells pin only the panel's top strip and outboard zone so it can bow behind the magazines. */
  pins?: PinSpec[];
}

export function microRigAssembly(pieces: Piece[], r: ResolvedInputs): MicroRigAssembly | null {
  const front = pieces.find((p) => p.id === PANEL_FRONT_ID);
  const back = pieces.find((p) => p.id === PANEL_BACK_ID);
  if (!front || !back) return null;
  if (r.pocket_set === 'stacked_cells') return stackedAssembly(pieces, r, front, back);
  const face = pieces.find((p) => p.id === FACE_ID);
  if (!face || r.pocket_set !== 'mag_cells') return null;
  const faceEndHem = 0.5 * IN;
  const cardH = r.cell_height;
  const faceCutH = 2 * cardH;
  const magX0 = r.edge_margin;
  const cellTop = r.panel_height - cardH;
  const cellBottom = r.panel_height;
  const seams: SeamSpec[] = [];
  for (let k = 0; k <= r.cell_count; k++) {
    const xf = faceEndHem + k * r.face_per_cell;
    const xb = magX0 + k * r.cell_span;
    const name = k === 0 || k === r.cell_count ? 'outer side' : `division ${k}`;
    seams.push(
      { label: name, a: { pieceId: FACE_ID, from: { x: xf, y: faceCutH }, to: { x: xf, y: faceCutH - cardH } }, b: { pieceId: PANEL_FRONT_ID, from: { x: xb, y: cellBottom }, to: { x: xb, y: cellTop } } },
      { label: `${name} (outer layer)`, a: { pieceId: FACE_ID, from: { x: xf, y: 0 }, to: { x: xf, y: cardH } }, b: { pieceId: PANEL_FRONT_ID, from: { x: xb, y: cellBottom }, to: { x: xb, y: cellTop } }, gap: 2.4 },
    );
  }
  for (let k = 0; k < r.cell_count; k++) {
    const xf0 = faceEndHem + k * r.face_per_cell, xf1 = xf0 + r.face_per_cell;
    const xb0 = magX0 + k * r.cell_span, xb1 = xb0 + r.cell_span;
    seams.push(
      { label: `bottom gather ${k + 1}`, a: { pieceId: FACE_ID, from: { x: xf0, y: faceCutH }, to: { x: xf1, y: faceCutH } }, b: { pieceId: PANEL_FRONT_ID, from: { x: xb0, y: cellBottom }, to: { x: xb1, y: cellBottom } } },
      { label: `bottom gather ${k + 1} (outer layer)`, a: { pieceId: FACE_ID, from: { x: xf0, y: 0 }, to: { x: xf1, y: 0 } }, b: { pieceId: PANEL_FRONT_ID, from: { x: xb0, y: cellBottom }, to: { x: xb1, y: cellBottom } }, gap: 2.4 },
    );
  }
  // Panel layers meet at the sides and bottom (edge tape); the top stays open on the Velcro.
  seams.push(
    { label: 'layers, left', a: { pieceId: PANEL_FRONT_ID, from: { x: 0, y: 0 }, to: { x: 0, y: r.panel_height } }, b: { pieceId: PANEL_BACK_ID, from: { x: 0, y: 0 }, to: { x: 0, y: r.panel_height } } },
    { label: 'layers, right', a: { pieceId: PANEL_FRONT_ID, from: { x: r.panel_width, y: 0 }, to: { x: r.panel_width, y: r.panel_height } }, b: { pieceId: PANEL_BACK_ID, from: { x: r.panel_width, y: 0 }, to: { x: r.panel_width, y: r.panel_height } } },
    { label: 'layers, bottom', a: { pieceId: PANEL_FRONT_ID, from: { x: 0, y: r.panel_height }, to: { x: r.panel_width, y: r.panel_height } }, b: { pieceId: PANEL_BACK_ID, from: { x: 0, y: r.panel_height }, to: { x: r.panel_width, y: r.panel_height } } },
  );
  const singleFront: Piece = { ...front, quantity: 1 };
  const singleBack: Piece = { ...back, quantity: 1 };
  const singleFace: Piece = { ...face, quantity: 1 };
  return {
    pieces: [singleFront, singleFace, singleBack, ...pieces.filter((p) => ![PANEL_FRONT_ID, PANEL_BACK_ID, FACE_ID].includes(p.id))],
    object: {
      width: r.mag.width, depth: r.mag.thickness, height: r.mag.height, label: 'magazine', lift: 1 * IN,
      base: { pieceId: PANEL_FRONT_ID, point: { x: magX0 + r.cell_span / 2, y: cellBottom }, direction: { x: 0, y: -1 } },
    },
    placements: {
      // Face folded double at its mouth, stood one magazine deep in front of the panel, bottoms aligned.
      [FACE_ID]: { rootPoint: { x: faceEndHem + r.face_per_cell / 2, y: cardH + cardH / 2 }, dx: magX0 - faceEndHem, dy: cellBottom - faceCutH, dz: r.mag.thickness + 1 },
      [PANEL_BACK_ID]: { dx: 0, dy: 0, dz: -2.4 },
    },
    seams,
  };
}

/**
 * Stacked cells: the self-lined rear pouch sewn to the front layer at its divisions with the
 * magazine (flat side out) in column 1, and — two deep — the column-1 front pouch sewn over it at
 * the wider front-cell marks, so the wrap allowance shows as the face standing off the rear cell.
 */
function stackedAssembly(pieces: Piece[], r: ResolvedInputs, front: Piece, back: Piece): MicroRigAssembly | null {
  const rear = pieces.find((p) => p.id === REAR_POUCH_ID);
  if (!rear) return null;
  const frontPouch = r.cells_deep === 2 ? pieces.find((p) => p.id === FRONT_POUCH_ID) : undefined;
  const magX0 = r.edge_margin;
  const cellTop = r.panel_height - r.pouch_height;
  const cellBottom = r.panel_height;
  const n = r.cell_count;
  const parts = stackedCellAssembly({
    host: { pieceId: PANEL_FRONT_ID, x0: magX0, cellTop, cellBottom },
    cellCount: n, rearCellWidth: r.rear_cell_width, frontCellMark: r.front_cell_mark, pouchHeight: r.pouch_height,
    stackDepth: r.stack_depth, mag: r.mag, frontPouch: !!frontPouch,
  });
  const seams: SeamSpec[] = [
    ...parts.rearSideSeams,
    ...parts.rearBottomSeams,
    { label: 'layers, left', a: { pieceId: PANEL_FRONT_ID, from: { x: 0, y: 0 }, to: { x: 0, y: r.panel_height } }, b: { pieceId: PANEL_BACK_ID, from: { x: 0, y: 0 }, to: { x: 0, y: r.panel_height } } },
    { label: 'layers, right', a: { pieceId: PANEL_FRONT_ID, from: { x: r.panel_width, y: 0 }, to: { x: r.panel_width, y: r.panel_height } }, b: { pieceId: PANEL_BACK_ID, from: { x: r.panel_width, y: 0 }, to: { x: r.panel_width, y: r.panel_height } } },
    { label: 'layers, bottom', a: { pieceId: PANEL_FRONT_ID, from: { x: 0, y: r.panel_height }, to: { x: r.panel_width, y: r.panel_height } }, b: { pieceId: PANEL_BACK_ID, from: { x: 0, y: r.panel_height }, to: { x: r.panel_width, y: r.panel_height } } },
    ...parts.frontSeams,
  ];
  const body: Piece[] = [{ ...front, quantity: 1 }, { ...rear, quantity: 1 }, { ...back, quantity: 1 }];
  const placements: Record<string, PiecePlacement> = {
    [REAR_POUCH_ID]: parts.rearPlacement,
    [PANEL_BACK_ID]: { dx: 0, dy: 0, dz: -2.4 },
  };
  if (frontPouch && parts.frontPlacement) {
    body.splice(2, 0, { ...frontPouch, quantity: 1 });
    placements[FRONT_POUCH_ID] = parts.frontPlacement;
  }
  // One magazine only (the rear one, drawn by the viewer): no rigid box for the front magazine.
  // Two boxes cannot show the bowing that lets a real front pouch close (docs/decisions.md, 2026-12-22).
  return {
    pieces: [...body, ...pieces.filter((p) => ![PANEL_FRONT_ID, PANEL_BACK_ID, REAR_POUCH_ID, FRONT_POUCH_ID].includes(p.id))],
    // The magazine stands flat side out: its depth runs across the cell, its thickness out from the panel.
    object: parts.object,
    placements,
    seams,
    // A flat cell holds a magazine only because the panel bows behind it (the vault: the stack
    // "measures fatter than the arithmetic"). Hold the top strip and everything outboard of the cells.
    pins: [
      { pieceId: PANEL_FRONT_ID, rect: { x0: 0, y0: 0, x1: r.panel_width, y1: Math.max(0, cellTop - 6) } },
      { pieceId: PANEL_FRONT_ID, rect: { x0: 0, y0: 0, x1: Math.max(0, magX0 - 4), y1: r.panel_height } },
      { pieceId: PANEL_FRONT_ID, rect: { x0: magX0 + n * r.rear_cell_width + 6, y0: 0, x1: r.panel_width, y1: r.panel_height } },
    ],
  };
}
