import type { MarkerSource } from '../marker/plan.js';
import type { ResolvedMember } from './types.js';

export function kitSources(members: ResolvedMember[]): MarkerSource[] {
  return members.map((member) => ({
    sourceId: member.id,
    label: member.label,
    pieces: member.pieces,
    multiplier: member.quantity,
  }));
}
