// @vitest-environment node
/**
 * Roadmap 2a guard: the micro rig's stacked cells moved into the pouch engine
 * (`pouch-engine/construction/stackedCells.ts`) so the Mag Pouch can draw them
 * too. The rig's output must not change. Each hash is the SHA-256 of
 * JSON.stringify of the build result and of its 3D assembly, captured at
 * d757081 while the rig still drew the pieces itself.
 *
 * 2026-12-22: the three two-deep assembly hashes were updated when the rigid
 * box for the front magazine was removed from the 3D check. The build hashes
 * did not change, and each old assembly hash is reproduced exactly by adding
 * that one `solids` entry back, so nothing else moved.
 */
import { describe, it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { buildPattern, microRigAssembly } from '../index.js';
import type { MicroRigInputs } from '../types.js';

const FIXTURES: Record<string, MicroRigInputs> = {
  '.308 stacked, 2 columns x 2 deep': { units: 'in', panel_width_preset: 'r308_14', pocket_set: 'stacked_cells', magazine_preset_id: 'pmag_308_20', cell_count: 2, cells_deep: 2 },
  '5.56 stacked, 3 columns x 2 deep, wrap 0.75': { units: 'in', panel_width_preset: 'pals_16', pocket_set: 'stacked_cells', magazine_preset_id: 'ar15_30_round', cell_count: 3, cells_deep: 2, wrap_allowance: 0.75 },
  '5.56 stacked, 2 columns x 1 deep': { units: 'in', panel_width_preset: 'standard_13', pocket_set: 'stacked_cells', magazine_preset_id: 'ar15_30_round', cell_count: 2, cells_deep: 1 },
  'split front .308 stacked': { units: 'in', panel_width_preset: 'r308_14', pocket_set: 'stacked_cells', magazine_preset_id: 'pmag_308_20', cell_count: 1, cells_deep: 2, split_front: true },
  'mag cells (not stacked)': { units: 'in', panel_width_preset: 'standard_13', magazine_preset_id: 'ar15_30_round', cell_count: 3 },
};

const HASHES: Record<string, { build: string; assembly: string }> = {
  '.308 stacked, 2 columns x 2 deep': { build: 'f326053e9ef4ce3a3e2ec189f44abd3c6e5732b6ed482aa24a13b53324d4edcb', assembly: '65cc0f5e274ccf365ea631605e4e0223d2c1e7d300cbd61977c7152427e11fc6' },
  '5.56 stacked, 3 columns x 2 deep, wrap 0.75': { build: '78c9b73c9799aa5e90ab9c6e3678a9e24d8ec81ed3eb5c8368da6f554f902322', assembly: '31e85ea993353ec8bdd23b727276081d0af6f4cf792e28aa8c53f4446bc7edd2' },
  '5.56 stacked, 2 columns x 1 deep': { build: '6cf7811febc87698b52f528e1c51c16b9222a57c90a472afc6eb11fb03604a58', assembly: '0ab7a352865158142813e11a30959ee6c8796b93289da326a19a174dfb401d10' },
  'split front .308 stacked': { build: '764b2816487913d5ae7e34e4993887be92228d2c5deddf6b94215d99fbcc111d', assembly: 'fa10484febb1b54e99a8776ad7b104ff58a573682851f5432829fadf294b2c65' },
  'mag cells (not stacked)': { build: '59cef1cb7add7528ce342e5d6b63ab41d5eba9b859180bd8e06b64a2f374d0b8', assembly: '67fcd4613491ef42940214ac064cf6f4ba9feac8429788d2ed2ea5aef596c153' },
};

const sha = (v: unknown) => createHash('sha256').update(JSON.stringify(v) ?? 'undefined').digest('hex');

describe('micro rig output is pinned across the stacked-cell move (roadmap 2a)', () => {
  for (const [name, inputs] of Object.entries(FIXTURES)) {
    it(name, () => {
      const res = buildPattern(inputs);
      expect(res.ok, JSON.stringify(res)).toBe(true);
      if (!res.ok) return;
      const got = { build: sha(res.value), assembly: sha(microRigAssembly(res.value.pieces, res.value.resolved)) };
      expect(got).toEqual(HASHES[name]);
    });
  }
});
