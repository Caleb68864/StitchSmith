// @vitest-environment node
/**
 * Roadmap 2a guard: a one-deep Mag Pouch (cells_deep 1 or unset) must stay
 * byte-identical while the two-deep build is added. Each hash is the SHA-256
 * of JSON.stringify(buildPattern(inputs)) (timestamped pattern id fixed), the whole result: pattern, warnings,
 * BOM, steps, cut list and derived numbers. The hashes are those of
 * origin/main c5f68ac (this file passes unchanged on a checkout of it), from
 * before any stacked drawing code existed. If one changes, a one-deep output changed.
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
  'folded-T ar15, Velcro lid, PALS': '58b9dceff0c65adc1db11d32ebde4ec0033c35530d5cc0bfd6ba5a568169d0c0',
  'SOE 4-pack card, Velcro dot, PALS': '1f30aabc9d1d745c4992a6964a4b8e61ab23cbb01ed2f6dc410707acc7c68072',
  '.308 two-cell card, bungee, PALS': '970b72948160c4f886f2494581c83a31550d06017bd19c6dfa76352f9cadab12',
  'custom AK card, Velcro lid, Velcro panel': 'b95fc2efdbf9a106053d37de545e5e52a343b00c1296e32ccf704e7f3e808c6a',
  'card with pleat bottoms, malice': '992c03fa1f80b5fe537f1820ce7b728324d1b3c06785b9cefdcf84f4b75d389e',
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
