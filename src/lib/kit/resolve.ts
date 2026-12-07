import { buildMember } from './adapters.js';
import type { KitFile, ResolvedMember } from './types.js';

export function resolveKit(kit: KitFile): { ok: true; members: ResolvedMember[] } | { ok: false; errors: string[] } {
  const members: ResolvedMember[] = []; const errors: string[] = [];
  for (const member of kit.members) {
    const result = buildMember(member);
    if (result.ok) members.push({ id: member.id, label: member.label, quantity: member.quantity, generatorId: member.project.generatorId, pieces: result.pieces, hardware: result.hardware });
    else errors.push(result.error);
  }
  return errors.length ? { ok: false, errors } : { ok: true, members };
}
