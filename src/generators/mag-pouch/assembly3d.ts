/**
 * 3D check for the two-deep Mag Pouch card: the self-lined rear pouch sewn to
 * the hemmed back round a magazine standing flat side out in column 1, and the
 * column-1 front pouch sewn over it. Shares its seams with the micro rig via
 * `stackedCellAssembly`. One-deep cards are assembled by the page itself.
 *
 * The viewer holds one magazine (the rear one). The engine's second-magazine
 * collider is left out here on purpose: two rigid boxes cannot show the bowing
 * that lets a real front pouch close, so with it the seam gap reads 3.5 to
 * 6.8 mm on a .308 card at every legal wrap allowance, which says nothing
 * about the wrap. The front pouch is drawn empty and the wrap stays
 * mock-derived (docs/decisions.md, 2026-12-21).
 */
import type { Piece } from '../../lib/pattern-engine/graph/Piece.js';
import type { PiecePlacement } from '../../lib/fold-engine/index.js';
import type { SeamSpec, PinSpec } from '../../lib/cloth-engine/index.js';
import {
  stackedCellAssembly, stackedBackGeometry, REAR_POUCH_ID, FRONT_POUCH_ID, STACK_BACK_ID,
} from '../../lib/pouch-engine/index.js';
import { POUCH_END_HEM_MM, FRONT_POUCH_BOTTOM_HEM_MM } from '../../lib/pouch-engine/construction/stackedCells.js';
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
  // Lid closure: the lid tip (hook) to the outer layer of the column-1 front pouch (loop), as on the one-deep card.
  const seams: SeamSpec[] = [...parts.rearSideSeams, ...parts.rearBottomSeams, ...parts.frontSeams];
  if (g.lidFoldY !== null && front && parts.frontPlacement) {
    const hook = r.retention === 'flap_velcro' ? inToMm(r.hookLengthIn) : 25;
    const overlap = inToMm(r.closureOverlapIn);
    const xb = g.x0 + cells.rearCellWidth / 2;
    const xf = cells.frontCellMark / 2 + POUCH_END_HEM_MM;
    // Hook centre: past the tip hem and the pull channel fold-back.
    const yBack = backParams.backHem + inToMm(r.pullChannelDepthIn) + hook / 2;
    // The front pouch's mouth fold sits pouchHeight + half its bottom hem from the top; the outer layer is above it.
    const yFront = cells.pouchHeight + FRONT_POUCH_BOTTOM_HEM_MM / 2 - Math.max(6, overlap - hook / 2);
    seams.push({
      label: 'closure 1', samples: 3,
      a: { pieceId: STACK_BACK_ID, from: { x: xb - 15, y: yBack }, to: { x: xb + 15, y: yBack } },
      b: { pieceId: FRONT_POUCH_ID, from: { x: xf - 15, y: yFront }, to: { x: xf + 15, y: yFront } },
    });
  }
  const y0 = g.lidFoldY ?? 0;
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
    seams,
    pins: [
      { pieceId: STACK_BACK_ID, rect: { x0: 0, y0, x1: g.cutW, y1: Math.max(y0, g.mouthY - 6) } },
      { pieceId: STACK_BACK_ID, rect: { x0: 0, y0, x1: Math.max(0, g.x0 - 4), y1: g.cutH } },
      { pieceId: STACK_BACK_ID, rect: { x0: g.x0 + g.finishedW + 4, y0, x1: g.cutW, y1: g.cutH } },
    ],
  };
}

/**
 * Seams for the one-deep 3D check, in flat pattern coordinates: the pleated
 * card's face to its back (divisions, sides, gathered bottoms) or the folded-T
 * wings, plus the lid closure. Drawing only: no cut piece reads this.
 */
export function oneDeepFoldSeams(r: ResolvedMagPouch): SeamSpec[] {
  const seams: SeamSpec[] = [];
  const hook = inToMm(r.hookLengthIn);
  const overlap = inToMm(r.closureOverlapIn);
  const channel = inToMm(r.pullChannelDepthIn);
  if (r.construction === 'pleated_card') {
    const cells = r.cellCount;
    const backHem = inToMm(r.backHemIn);
    const faceEndHem = inToMm(r.faceEndHemIn);
    const span = inToMm(r.cellSpanIn);
    const fpc = inToMm(r.facePerCellIn);
    const cardH = inToMm(r.pouchHeightIn);
    const flap = inToMm(r.flapLengthIn);
    const akHem = r.akFaceHem ? 0.75 * 25.4 : 0;
    const faceCutH = 2 * cardH + akHem;
    const cardBottomY = backHem + flap + cardH;
    // Divisions and outer sides: face root half to the card, running the card height.
    for (let k = 0; k <= cells; k++) {
      const xf = faceEndHem + k * fpc;
      const xb = backHem + k * span;
      const name = k === 0 || k === cells ? 'outer side' : `division ${k}`;
      // The division stitching runs through BOTH face layers and the back: seam the inner
      // (root) half and the outer half of the folded face to the same back line.
      seams.push(
        { label: name, a: { pieceId: 'face', from: { x: xf, y: faceCutH }, to: { x: xf, y: faceCutH - cardH } }, b: { pieceId: 'back', from: { x: xb, y: cardBottomY }, to: { x: xb, y: cardBottomY - cardH } } },
        { label: `${name} (outer layer)`, a: { pieceId: 'face', from: { x: xf, y: akHem }, to: { x: xf, y: akHem + cardH } }, b: { pieceId: 'back', from: { x: xb, y: cardBottomY }, to: { x: xb, y: cardBottomY - cardH } }, gap: 2.4 },
      );
    }
    // Face bottom, per cell, both layers: 4 7/8" of face onto 3" of card. The seam samples by
    // the shorter side, so the face's extra length gathers into the lips under the magazine.
    for (let k = 0; k < cells; k++) {
      const xf0 = faceEndHem + k * fpc, xf1 = xf0 + fpc;
      const xb0 = backHem + k * span, xb1 = xb0 + span;
      seams.push(
        { label: `bottom gather ${k + 1}`, a: { pieceId: 'face', from: { x: xf0, y: faceCutH }, to: { x: xf1, y: faceCutH } }, b: { pieceId: 'back', from: { x: xb0, y: cardBottomY }, to: { x: xb1, y: cardBottomY } } },
        { label: `bottom gather ${k + 1} (outer layer)`, a: { pieceId: 'face', from: { x: xf0, y: akHem }, to: { x: xf1, y: akHem } }, b: { pieceId: 'back', from: { x: xb0, y: cardBottomY }, to: { x: xb1, y: cardBottomY } }, gap: 2.4 },
      );
    }
    if (r.hasFlap) {
      // Lid tip (hook) to the face's outer half (loop), one closure per cell.
      for (let k = 0; k < cells; k++) {
        const xf = faceEndHem + (k + 0.5) * fpc;
        const xb = backHem + (k + 0.5) * span;
        seams.push({
          label: `closure ${k + 1}`, samples: 3,
          // Hook centre: past the tip hem and the pull channel fold-back (the hook sits below the channel).
          a: { pieceId: 'back', from: { x: xb - 15, y: backHem + channel + hook / 2 }, to: { x: xb + 15, y: backHem + channel + hook / 2 } },
          b: { pieceId: 'face', from: { x: xf - 15, y: akHem + cardH - overlap + hook / 2 }, to: { x: xf + 15, y: akHem + cardH - overlap + hook / 2 } },
        });
      }
    }
    return seams;
  }
  // Folded-T: each front wing's outer edge sews to the back wing's seam line, mouth to mouth.
  const sa = inToMm(r.seamAllowanceIn);
  const ph = inToMm(r.pouchHeightIn);
  const cd = inToMm(r.cellDepthIn);
  const w = inToMm(r.cellSpanIn) + 2 * cd + 2 * sa;
  const mouthBack = sa + 2 * ph + cd;
  // Each wing wraps the side and its outer edge lands on the opposite panel one SA inside
  // that panel's wing fold, mouth to mouth (the wings overlap into a double-layer side).
  const xIn = sa + cd + sa;
  seams.push(
    { label: 'front wing, left', a: { pieceId: 'body', from: { x: 0, y: sa }, to: { x: 0, y: sa + ph } }, b: { pieceId: 'body', from: { x: xIn, y: mouthBack }, to: { x: xIn, y: mouthBack - ph } } },
    { label: 'front wing, right', a: { pieceId: 'body', from: { x: w, y: sa }, to: { x: w, y: sa + ph } }, b: { pieceId: 'body', from: { x: w - xIn, y: mouthBack }, to: { x: w - xIn, y: mouthBack - ph } } },
    { label: 'back wing, left', a: { pieceId: 'body', from: { x: 0, y: mouthBack }, to: { x: 0, y: mouthBack - ph } }, b: { pieceId: 'body', from: { x: xIn, y: sa }, to: { x: xIn, y: sa + ph } } },
    { label: 'back wing, right', a: { pieceId: 'body', from: { x: w, y: mouthBack }, to: { x: w, y: mouthBack - ph } }, b: { pieceId: 'body', from: { x: w - xIn, y: sa }, to: { x: w - xIn, y: sa + ph } } },
  );
  if (r.hasFlap) {
    const h = mouthBack + inToMm(r.flapLengthIn) + sa;
    seams.push({
      label: 'lid closure', samples: 3,
      a: { pieceId: 'body', from: { x: w / 2 - 15, y: h - sa - hook / 2 }, to: { x: w / 2 + 15, y: h - sa - hook / 2 } },
      b: { pieceId: 'body', from: { x: w / 2 - 15, y: sa + overlap - hook / 2 }, to: { x: w / 2 + 15, y: sa + overlap - hook / 2 } },
    });
  }
  return seams;
}
