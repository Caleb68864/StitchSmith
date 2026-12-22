/**
 * 3D check for the two-deep Mag Pouch card: the self-lined rear pouch sewn to
 * the hemmed back round a magazine standing flat side out in column 1, and the
 * column-1 front pouch sewn over it. Shares its seams with the micro rig via
 * `stackedCellAssembly`. One-deep cards are assembled by the page itself.
 *
 * The viewer holds one magazine (the rear one). The engine's second-magazine
 * collider is left out here on purpose: two rigid boxes cannot show the bowing
 * that lets a real front pouch close, so with it the seam gap reads 3.5 to
 * 4.3 mm on a .308 card at every legal wrap allowance, which says nothing
 * about the wrap. The front pouch is drawn empty and the wrap stays
 * mock-derived (docs/decisions.md, 2026-12-21).
 */
import type { Piece } from '../../lib/pattern-engine/graph/Piece.js';
import type { PiecePlacement } from '../../lib/fold-engine/index.js';
import type { SeamSpec, PinSpec } from '../../lib/cloth-engine/index.js';
import {
  stackedCellAssembly, stackedBackGeometry, REAR_POUCH_ID, FRONT_POUCH_ID, STACK_BACK_ID,
} from '../../lib/pouch-engine/index.js';
import type { StackedAssemblyParts } from '../../lib/pouch-engine/index.js';
import { inToMm, toStackedParams, type ResolvedMagPouch } from './resolve.js';

export interface MagPouchStackedAssembly {
  pieces: Piece[];
  object: StackedAssemblyParts['object'];
  placements: Record<string, PiecePlacement>;
  seams: SeamSpec[];
  /** The back is held by its top strip and side hems so it can bow behind the magazines. */
  pins: PinSpec[];
}

/** 3D check for the two-deep card: the rear pouch sewn to the hemmed back round a magazine, the column-1 front pouch over it. Null unless the card is two deep. */
export function magPouchStackedAssembly(pieces: Piece[], r: ResolvedMagPouch): MagPouchStackedAssembly | null {
  if (!r.stacked) return null;
  const back = pieces.find((p) => p.id === STACK_BACK_ID);
  const rear = pieces.find((p) => p.id === REAR_POUCH_ID);
  if (!back || !rear) return null;
  const front = pieces.find((p) => p.id === FRONT_POUCH_ID);
  const { cells, back: backParams } = toStackedParams(r);
  const g = stackedBackGeometry(backParams);
  const parts = stackedCellAssembly({
    host: { pieceId: STACK_BACK_ID, x0: g.x0, cellTop: g.mouthY, cellBottom: g.bottomY },
    cellCount: cells.cellCount,
    rearCellWidth: cells.rearCellWidth,
    frontCellMark: cells.frontCellMark,
    pouchHeight: cells.pouchHeight,
    stackDepth: cells.stackDepth,
    mag: { width: inToMm(r.magIn.width), thickness: inToMm(r.magIn.thickness), height: inToMm(r.magIn.height) },
    frontPouch: !!front,
  });
  const placements: Record<string, PiecePlacement> = { [REAR_POUCH_ID]: parts.rearPlacement };
  if (front && parts.frontPlacement) placements[FRONT_POUCH_ID] = parts.frontPlacement;
  const body = [STACK_BACK_ID, REAR_POUCH_ID, FRONT_POUCH_ID];
  return {
    pieces: [
      { ...back, quantity: 1 },
      { ...rear, quantity: 1 },
      ...(front ? [{ ...front, quantity: 1 }] : []),
      ...pieces.filter((p) => !body.includes(p.id)),
    ],
    object: parts.object,
    placements,
    seams: [...parts.rearSideSeams, ...parts.rearBottomSeams, ...parts.frontSeams],
    pins: [
      { pieceId: STACK_BACK_ID, rect: { x0: 0, y0: 0, x1: g.cutW, y1: Math.max(0, g.mouthY - 6) } },
      { pieceId: STACK_BACK_ID, rect: { x0: 0, y0: 0, x1: Math.max(0, g.x0 - 4), y1: g.cutH } },
      { pieceId: STACK_BACK_ID, rect: { x0: g.x0 + g.finishedW + 4, y0: 0, x1: g.cutW, y1: g.cutH } },
    ],
  };
}
