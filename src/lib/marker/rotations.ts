import type { Piece } from '../pattern-engine/graph/Piece.js';

export function grainAngleOf(piece: Piece): number | null {
  const grain = piece.annotations?.find((annotation) => annotation.kind === 'grain');
  return grain ? grain.angle ?? 90 : null;
}

export function allowedRotations({ grainAngleDeg, nap }: { grainAngleDeg: number | null; nap: boolean }): number[] {
  if (grainAngleDeg === null) return nap ? [0] : [0, 90, 180, 270];
  const base = (((90 - grainAngleDeg) % 180) + 180) % 180;
  return nap ? [base] : [base, (base + 180) % 360];
}
