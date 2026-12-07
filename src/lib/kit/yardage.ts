import { planMarker, type MarkerOptions, type MarkerPlan } from '../marker/plan.js';
import { kitSources } from './sources.js';
import { resolveKit } from './resolve.js';
import type { KitFile, ResolvedMember } from './types.js';

export type KitPlanResult = { ok: true; plan: MarkerPlan; members: ResolvedMember[] } | { ok: false; error: string };

export function planResolvedKit(
  members: ResolvedMember[],
  settings: { fabricWidthMm?: number; napMaterialIds?: string[] },
  options: Partial<MarkerOptions> = {},
): KitPlanResult {
  const widthMm = options.widthMm ?? settings.fabricWidthMm;
  if (widthMm === undefined) return { ok: false, error: 'choose a fabric width' };
  const napMaterialIds = [...new Set([...(settings.napMaterialIds ?? []), ...(options.napMaterialIds ?? [])])];
  const result = planMarker(kitSources(members), { ...options, widthMm, napMaterialIds });
  return result.ok ? { ok: true, plan: result.plan, members } : result;
}

export function planKit(kit: KitFile, options: Partial<MarkerOptions> = {}): KitPlanResult {
  const resolved = resolveKit(kit);
  if (!resolved.ok) return { ok: false, error: resolved.errors.join('; ') };
  return planResolvedKit(resolved.members, { fabricWidthMm: kit.fabricWidthMm, napMaterialIds: kit.napMaterialIds }, options);
}
