// @vitest-environment node
/**
 * Roadmap 2a guard: a one-deep Mag Pouch (cells_deep 1 or unset) must stay
 * byte-identical while the two-deep build is added. Each hash is the SHA-256
 * of JSON.stringify(buildPattern(inputs)) (timestamped pattern id fixed), the whole result: pattern, warnings,
 * BOM, steps, cut list and derived numbers. Captured at d757081, before any
 * stacked drawing code existed. If one changes, a one-deep output changed.
 */
import { describe, it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { buildPattern } from '../buildPattern.js';
import type { MagPouchInputs } from '../types.js';

const base = { drainage: 'open_corner', seamAllowance: 0.375 } as const;
const FIXTURES: Record<string, MagPouchInputs> = {
  'folded-T ar15, Velcro lid, PALS': { ...base, magazine: { mode: 'predefined', presetId: 'ar15_30_round', units: 'in' }, retention: 'flap_velcro', attachment: 'pals' },
  'SOE 4-pack card, Velcro dot, PALS': { ...base, magazine: { mode: 'predefined', presetId: 'ar15_30_round', units: 'in' }, construction: 'pleated_card', cell_count: 4, face_per_cell: 4.875, exposed_percentage: 5.5 / 7.5, retention: 'velcro_dot', attachment: 'pals' },
  '.308 two-cell card, bungee, PALS': { ...base, magazine: { mode: 'predefined', presetId: 'pmag_308_20', units: 'in' }, construction: 'pleated_card', cell_count: 2, exposed_percentage: 0.65, retention: 'open_top_bungee', attachment: 'pals' },
  'custom AK card, Velcro lid, Velcro panel': { ...base, magazine: { mode: 'custom', width: 2.8, thickness: 1.1, height: 9, units: 'in', platform: 'ak' }, construction: 'pleated_card', retention: 'flap_velcro', attachment: 'velcro_panel' },
  'card with pleat bottoms, malice': { ...base, magazine: { mode: 'predefined', presetId: 'ar15_30_round', units: 'in' }, construction: 'pleated_card', cell_count: 3, bottom_style: 'pleat', retention: 'none', attachment: 'malice' },
};

const HASHES: Record<string, string> = {
  'folded-T ar15, Velcro lid, PALS': '714d4a5b4a684bdf63c26c788e62e8cf955710fbe567f3e721582989aeeea7b8',
  'SOE 4-pack card, Velcro dot, PALS': '6dec40a7231d1b86a38473185a0793ec80d46e6a4431b4f11ec0c21416733259',
  '.308 two-cell card, bungee, PALS': 'a2946024b3003a2b3a1de1ad1fd26cd967adfd76c59524d320d7f39f8906d79f',
  'custom AK card, Velcro lid, Velcro panel': '525a19e96aa57bb6ceed188361923628093f4da8bb317be47dbd4cc68a4689f7',
  'card with pleat bottoms, malice': 'cdbbc0c655747b3a7a5f3aff0f7e8859abe1f08f8cfd909a3a72aba55f4c3623',
};

/** `pattern.id` carries a build timestamp, so it is fixed before hashing. */
const hash = (i: MagPouchInputs) => {
  const r = buildPattern(i);
  return createHash('sha256').update(JSON.stringify({ ...r, pattern: { ...r.pattern, id: 'pinned' } })).digest('hex');
};

describe('one-deep Mag Pouch output is pinned (roadmap 2a)', () => {
  for (const [name, inputs] of Object.entries(FIXTURES)) {
    it(name, () => {
      expect(hash(inputs)).toBe(HASHES[name]);
    });
    it(`${name} — cells_deep 1 with two-deep-only inputs set changes nothing`, () => {
      const inert = { ...inputs, cells_deep: 1, wrap_allowance: 0.7, back_height_above_pouch: 3 } as MagPouchInputs;
      expect(hash(inert)).toBe(HASHES[name]);
    });
  }
});
