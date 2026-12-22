/**
 * 3D seams of a stacked cell column on any host piece: the self-lined rear
 * pouch sewn to the host at every division and side (both layers), its bottom
 * via the cradle, and, two deep, the column-1 front pouch sewn over it. Moved
 * out of the micro rig's assembly so the Mag Pouch's two-deep card shares it.
 */
import type { SeamSpec, Solid, Vec3 } from '../../cloth-engine/index.js';
import type { PiecePlacement } from '../../fold-engine/index.js';
import type { Point } from '../../pattern-engine/graph/Point.js';
import { REAR_POUCH_ID, FRONT_POUCH_ID, POUCH_END_HEM_MM, FRONT_POUCH_BOTTOM_HEM_MM } from './stackedCells.js';

const IN = 25.4;

/** [mock-derived] Cloth simulation rest gap for the three-layer front/rear pouch side join; no vault source. */
export const FRONT_POUCH_LAYER_GAP_MM = 3.6;

export interface StackedAssemblyParams {
  /** Piece the rear pouch sews to, and where on it (flat pattern coordinates, mm). */
  host: { pieceId: string; x0: number; cellTop: number; cellBottom: number };
  cellCount: number;
  rearCellWidth: number;
  frontCellMark: number;
  pouchHeight: number;
  stackDepth: number;
  mag: { width: number; thickness: number; height: number };
  /** Sew the column-1 front pouch over the rear pouch (two deep, and the piece exists). */
  frontPouch: boolean;
}
export interface StackedAssemblyParts {
  /** Rear pouch to host: every division and side (both layers), in order. */
  rearSideSeams: SeamSpec[];
  /** Rear pouch bottom to host via the cradle (both layers). */
  rearBottomSeams: SeamSpec[];
  /** Column-1 front pouch to the rear pouch; empty when `frontPouch` is false. */
  frontSeams: SeamSpec[];
  rearPlacement: PiecePlacement;
  frontPlacement?: PiecePlacement;
  /** The rear magazine as a collider while the front pouch wraps it; only with a front pouch. */
  solids?: Solid[];
  object: { width: number; depth: number; height: number; label: string; lift: number; base: { pieceId: string; point: Point; direction: Point } };
}

export function stackedCellAssembly(p: StackedAssemblyParams): StackedAssemblyParts {
  const hem = POUCH_END_HEM_MM;
  const ph = p.pouchHeight;
  const { pieceId: hostId, x0: magX0, cellTop, cellBottom } = p.host;
  const n = p.cellCount;
  const rearSideSeams: SeamSpec[] = [];
  // Rear pouch: root half (below the mouth fold) to the host at every division and both sides.
  for (let k = 0; k <= n; k++) {
    const xr = hem + k * p.rearCellWidth;
    const xb = magX0 + k * p.rearCellWidth;
    rearSideSeams.push(
      { label: k === 0 || k === n ? 'rear outer side' : `rear division ${k}`, a: { pieceId: REAR_POUCH_ID, from: { x: xr, y: 2 * ph }, to: { x: xr, y: ph } }, b: { pieceId: hostId, from: { x: xb, y: cellBottom }, to: { x: xb, y: cellTop } } },
      { label: `rear ${k} (outer layer)`, a: { pieceId: REAR_POUCH_ID, from: { x: xr, y: 0 }, to: { x: xr, y: ph } }, b: { pieceId: hostId, from: { x: xb, y: cellBottom }, to: { x: xb, y: cellTop } }, gap: 2.4 },
    );
  }
  // The cradle webbing spans the cell bottom from the pouch face to the host, so the pouch bottom
  // hangs one magazine thickness in front of the host's bottom line rather than against it.
  const bottomGap = p.mag.thickness + 2;
  const rearBottomSeams: SeamSpec[] = [
    { label: 'rear bottom (via cradle)', a: { pieceId: REAR_POUCH_ID, from: { x: hem, y: 2 * ph }, to: { x: hem + n * p.rearCellWidth, y: 2 * ph } }, b: { pieceId: hostId, from: { x: magX0, y: cellBottom }, to: { x: magX0 + n * p.rearCellWidth, y: cellBottom } }, gap: bottomGap },
    { label: 'rear bottom, outer layer (via cradle)', a: { pieceId: REAR_POUCH_ID, from: { x: hem, y: 0 }, to: { x: hem + n * p.rearCellWidth, y: 0 } }, b: { pieceId: hostId, from: { x: magX0, y: cellBottom }, to: { x: magX0 + n * p.rearCellWidth, y: cellBottom } }, gap: bottomGap + 1.2 },
  ];
  const rearPlacement: PiecePlacement = { rootPoint: { x: hem + p.rearCellWidth / 2, y: ph + ph / 2 }, dx: magX0 - hem, dy: cellBottom - 2 * ph, dz: p.mag.thickness + 1 };
  const frontSeams: SeamSpec[] = [];
  let frontPlacement: PiecePlacement | undefined;
  let solids: Solid[] | undefined;
  if (p.frontPouch) {
    solids = [{
      kind: 'box',
      center: [magX0 + p.rearCellWidth / 2, -cellBottom + (p.mag.height / 2 + 4), 0.6 + p.stackDepth - p.mag.thickness / 2] as Vec3,
      half: [p.mag.width / 2, p.mag.height / 2, p.mag.thickness / 2],
    }];
    // Column-1 front pouch: its sides sew to the rear pouch's first two divisions, one stack layer out.
    const fw = p.frontCellMark + 2 * hem;
    const fh = 2 * ph + FRONT_POUCH_BOTTOM_HEM_MM;
    frontPlacement = { rootPoint: { x: fw / 2, y: ph + 0.5 * IN + ph / 2 }, dx: magX0 - hem, dy: cellBottom - fh, dz: p.stackDepth + 3 };
    const xr0 = hem, xr1 = hem + p.rearCellWidth;
    const yTop = ph + 0.5 * IN, yBot = fh - FRONT_POUCH_BOTTOM_HEM_MM;
    const rearSideTop = 2 * ph - (yBot - yTop);
    frontSeams.push(
      { label: 'front pouch left', a: { pieceId: FRONT_POUCH_ID, from: { x: hem, y: yBot }, to: { x: hem, y: yTop } }, b: { pieceId: REAR_POUCH_ID, from: { x: xr0, y: 2 * ph }, to: { x: xr0, y: rearSideTop } }, gap: FRONT_POUCH_LAYER_GAP_MM },
      { label: 'front pouch right', a: { pieceId: FRONT_POUCH_ID, from: { x: fw - hem, y: yBot }, to: { x: fw - hem, y: yTop } }, b: { pieceId: REAR_POUCH_ID, from: { x: xr1, y: 2 * ph }, to: { x: xr1, y: rearSideTop } }, gap: FRONT_POUCH_LAYER_GAP_MM },
      { label: 'front pouch bottom (via cradle)', a: { pieceId: FRONT_POUCH_ID, from: { x: hem, y: yBot }, to: { x: fw - hem, y: yBot } }, b: { pieceId: REAR_POUCH_ID, from: { x: xr0, y: 2 * ph }, to: { x: xr1, y: 2 * ph } }, gap: bottomGap },
    );
  }
  return {
    rearSideSeams,
    rearBottomSeams,
    frontSeams,
    rearPlacement,
    ...(frontPlacement ? { frontPlacement } : {}),
    ...(solids ? { solids } : {}),
    // The magazine stands flat side out: its depth runs across the cell, its thickness out from the host.
    object: {
      width: p.mag.width, depth: p.mag.thickness, height: p.mag.height, label: 'magazine', lift: 4,
      base: { pieceId: hostId, point: { x: magX0 + p.rearCellWidth / 2, y: cellBottom }, direction: { x: 0, y: -1 } },
    },
  };
}
