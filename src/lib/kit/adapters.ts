import type { KitMember, KitHardwareItem } from './types.js';
import type { Piece } from '../pattern-engine/graph/Piece.js';
import { generatorTitle } from '../../export/projectEnvelopeIO.js';
import { buildPattern as microRig } from '../../generators/micro-rig/index.js';
import { buildPattern as sling } from '../../generators/sling/index.js';
import { buildPattern as organizer } from '../../generators/organizer/index.js';
import { buildPattern as fannyPack } from '../../generators/fanny-pack/index.js';
import { buildPattern as clamshellPack } from '../../generators/clamshell-pack/index.js';
import { buildPattern as plateCarrier } from '../../generators/plate-carrier/index.js';
import { buildPattern as lbv } from '../../generators/lbv/index.js';
import { buildPattern as paddedStrap } from '../../generators/padded-strap/index.js';
import { buildPattern as magPouch } from '../../generators/mag-pouch/index.js';

export const KIT_GENERATOR_IDS = ['micro-rig', 'sling', 'organizer', 'fanny-pack', 'clamshell-pack', 'plate-carrier', 'lbv', 'padded-strap', 'mag-pouch'] as const;
type BuildShape = { ok: true; value: { pieces: Piece[]; hardware: Array<{ id: string; name: string; quantity: number; notes?: string }> } } | { ok: false; errors: Array<{ message: string }> };
type MagShape = { pattern: { pieces: Piece[] }; bom: { hardware: Array<{ id: string; name: string; quantity: number; notes?: string }> } };
function shared(build: (inputs: never) => unknown, inputs: Record<string, unknown>): BuildShape { return build(inputs as never) as BuildShape; }
export function buildMember(member: KitMember): { ok: true; pieces: Piece[]; hardware: KitHardwareItem[] } | { ok: false; error: string } {
  const id = member.project.generatorId; const title = generatorTitle(id);
  try {
    let pieces: Piece[]; let hardware: KitHardwareItem[];
    if (id === 'mag-pouch') { const result = magPouch(member.project.inputs as never) as MagShape; pieces = result.pattern.pieces; hardware = result.bom.hardware; }
    else {
      const builds: Record<string, (inputs: never) => unknown> = { 'micro-rig': microRig as (inputs: never) => unknown, sling: sling as (inputs: never) => unknown, organizer: organizer as (inputs: never) => unknown, 'fanny-pack': fannyPack as (inputs: never) => unknown, 'clamshell-pack': clamshellPack as (inputs: never) => unknown, 'plate-carrier': plateCarrier as (inputs: never) => unknown, lbv: lbv as (inputs: never) => unknown, 'padded-strap': paddedStrap as (inputs: never) => unknown };
      const result = shared(builds[id], member.project.inputs);
      if (!result.ok) return { ok: false, error: `${member.label}: could not build ${title} (${result.errors[0]?.message ?? 'build failed'})` };
      pieces = result.value.pieces; hardware = result.value.hardware;
    }
    return { ok: true, pieces, hardware: hardware.map(item => ({ id: item.id, name: item.name, quantity: item.quantity, ...(item.notes === undefined ? {} : { notes: item.notes }) })) };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    return { ok: false, error: `${member.label}: could not build ${title} (${reason})` };
  }
}
