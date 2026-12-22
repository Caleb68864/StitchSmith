// @vitest-environment node
/**
 * Removable-lid guard: with `lid_style` unset or 'sewn', every Mag Pouch build
 * must stay byte-identical. Each hash is the SHA-256 of
 * JSON.stringify(buildPattern(inputs)) (timestamped pattern id fixed), captured
 * at origin/main 06c9cc8 before any removable-lid code existed. The one-deep
 * fixtures of oneDeepPin.test.ts are pinned there; these add the lids and the
 * two-deep cards. If one changes, an existing output changed. The hashes were
 * re-verified unchanged on main 4d20643 after PR 25.
 */
import { describe, it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { buildPattern } from '../buildPattern.js';
import type { MagPouchInputs } from '../types.js';

const base = { drainage: 'open_corner', seamAllowance: 0.375 } as const;
const pmag = { mode: 'predefined', presetId: 'pmag_308_20', units: 'in' } as const;
const ar = { mode: 'predefined', presetId: 'ar15_30_round', units: 'in' } as const;
const FIXTURES: Record<string, MagPouchInputs> = {
  'one deep .308 card, Velcro lid, PALS': { ...base, magazine: pmag, construction: 'pleated_card', cell_count: 2, exposed_percentage: 0.65, retention: 'flap_velcro', attachment: 'pals' },
  'one deep 5.56 card, snap lid, Velcro panel': { ...base, magazine: ar, construction: 'pleated_card', cell_count: 3, retention: 'flap_snap', attachment: 'velcro_panel' },
  'one deep 5.56 card, buckle lid, malice': { ...base, magazine: ar, construction: 'pleated_card', cell_count: 1, retention: 'flap_fastex', attachment: 'malice' },
  'folded-T .308, Velcro lid': { ...base, magazine: pmag, retention: 'flap_velcro', attachment: 'pals' },
  'two deep .308, bungee': { ...base, magazine: pmag, construction: 'pleated_card', cell_count: 2, cells_deep: 2, exposed_percentage: 0.65, retention: 'open_top_bungee', attachment: 'pals' },
  'two deep .308, Velcro lid': { ...base, magazine: pmag, construction: 'pleated_card', cell_count: 2, cells_deep: 2, exposed_percentage: 0.65, retention: 'flap_velcro', attachment: 'pals' },
  'two deep .308, snap lid, face PALS': { ...base, magazine: pmag, construction: 'pleated_card', cell_count: 2, cells_deep: 2, exposed_percentage: 0.65, retention: 'flap_snap', attachment: 'pals', face_pals: true },
  'two deep 5.56, Velcro dot, Velcro panel': { ...base, magazine: ar, construction: 'pleated_card', cell_count: 1, cells_deep: 2, wrap_allowance: 0.75, back_height_above_pouch: 1.5, retention: 'velcro_dot', attachment: 'velcro_panel' },
};

const HASHES: Record<string, string> = {
  'one deep .308 card, Velcro lid, PALS': '5d7f0a056f91b0812d1b9676ab22cda9d27d72fd4ca61bc785e0a69c27f2166d',
  'one deep 5.56 card, snap lid, Velcro panel': '0903edaf8c721571a5c54d46d62f1fd7719985b203e97525d3608340a58ddfbf',
  'one deep 5.56 card, buckle lid, malice': 'e86b7caf843b81b3ecc18d40ba2dab9d72d0cc7d0a13c77db669d0be4113560a',
  'folded-T .308, Velcro lid': '70fa8f584354edfd983d2778a72f3cfc62a941f266df3347966c81280d6e0fa7',
  'two deep .308, bungee': 'f4e3f8c65cdee9d77355e1e6dfda40fa24b77c60f5f24b57766ff6d555c98501',
  'two deep .308, Velcro lid': '8b61a766af8863a4858352f49981618096e8df7b04fe19f1e684b41bc4235c59',
  'two deep .308, snap lid, face PALS': '639c05df45d06300b1369564bf86150a9424257448f7555fc54bb14930c0a918',
  'two deep 5.56, Velcro dot, Velcro panel': '89dedb53157ad126ba18646b8b8177e1dc6005e3d9ed4472e85784b0b6785de3',
};

/** `pattern.id` carries a build timestamp, so it is fixed before hashing. */
const hash = (i: MagPouchInputs) => {
  const r = buildPattern(i);
  return createHash('sha256').update(JSON.stringify({ ...r, pattern: { ...r.pattern, id: 'pinned' } })).digest('hex');
};

describe('sewn-lid and two-deep Mag Pouch output is pinned (removable lid)', () => {
  for (const [name, inputs] of Object.entries(FIXTURES)) {
    it(name, () => {
      expect(hash(inputs)).toBe(HASHES[name]);
    });
    it(`${name}: lid_style 'sewn' with removable-only inputs set changes nothing`, () => {
      const inert = { ...inputs, lid_style: 'sewn', lid_front_closure: 'bungee', lid_root_hook: 2, lid_root_travel: 1 } as MagPouchInputs;
      expect(hash(inert)).toBe(HASHES[name]);
    });
  }
});
