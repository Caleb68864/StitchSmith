/**
 * inputs-validation.test.ts
 * Verifies `validateInputs` returns the correct shape for valid and invalid inputs.
 */

import { describe, it, expect } from 'vitest';
import { validateInputs } from '../inputs.js';
import type { MagPouchInputs } from '../types.js';

function validInputs(overrides: Partial<MagPouchInputs> = {}): MagPouchInputs {
  return {
    magazine: { mode: 'predefined', presetId: 'ar15_30_round', units: 'in' },
    retention: 'flap_velcro',
    attachment: 'pals',
    drainage: 'open_corner',
    seamAllowance: 0.375,
    ...overrides,
  };
}

describe('validateInputs', () => {
  // ── Valid cases ─────────────────────────────────────────────────────────────

  it('returns { ok: true } for a fully-valid predefined input', () => {
    expect(validateInputs(validInputs())).toEqual({ ok: true });
  });

  it('returns { ok: true } for valid custom magazine dimensions (inches)', () => {
    const result = validateInputs(
      validInputs({
        magazine: { mode: 'custom', width: 2.55, thickness: 1.0, height: 7.5, units: 'in' },
      }),
    );
    expect(result).toEqual({ ok: true });
  });

  it('returns { ok: true } for valid custom magazine dimensions (mm)', () => {
    const result = validateInputs(
      validInputs({
        magazine: { mode: 'custom', width: 64.77, thickness: 25.4, height: 190.5, units: 'mm' },
      }),
    );
    expect(result).toEqual({ ok: true });
  });

  it('returns { ok: true } for all allowed seam allowances', () => {
    for (const sa of [0.25, 0.375, 0.5] as const) {
      expect(validateInputs(validInputs({ seamAllowance: sa }))).toEqual({ ok: true });
    }
  });

  // ── Invalid cases — each rejection populates the specific field-name key ────

  it('rejects unknown predefined presetId with errors.presetId', () => {
    const result = validateInputs(
      validInputs({
        magazine: { mode: 'predefined', presetId: 'not_a_real_mag', units: 'in' },
      }),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors).toHaveProperty('presetId');
      // Must NOT be a generic _form key
      expect(Object.keys(result.errors)).not.toContain('_form');
    }
  });

  it('rejects negative custom width with errors.width', () => {
    const result = validateInputs(
      validInputs({
        magazine: { mode: 'custom', width: -1, thickness: 1.0, height: 7.5, units: 'in' },
      }),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors).toHaveProperty('width');
    }
  });

  it('rejects NaN custom width with errors.width', () => {
    const result = validateInputs(
      validInputs({
        magazine: { mode: 'custom', width: NaN, thickness: 1.0, height: 7.5, units: 'in' },
      }),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors).toHaveProperty('width');
    }
  });

  it('rejects zero custom thickness with errors.thickness', () => {
    const result = validateInputs(
      validInputs({
        magazine: { mode: 'custom', width: 2.55, thickness: 0, height: 7.5, units: 'in' },
      }),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors).toHaveProperty('thickness');
    }
  });

  it('rejects zero custom height with errors.height', () => {
    const result = validateInputs(
      validInputs({
        magazine: { mode: 'custom', width: 2.55, thickness: 1.0, height: 0, units: 'in' },
      }),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors).toHaveProperty('height');
    }
  });

  it('rejects ease_width > 1" with errors.ease_width', () => {
    const result = validateInputs(validInputs({ ease_width: 1.5 }));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors).toHaveProperty('ease_width');
    }
  });

  it('rejects ease_depth < 0 with errors.ease_depth', () => {
    const result = validateInputs(validInputs({ ease_depth: -0.1 }));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors).toHaveProperty('ease_depth');
    }
  });

  it('rejects exposed_percentage < 0.40 with errors.exposed_percentage', () => {
    const result = validateInputs(validInputs({ exposed_percentage: 0.2 }));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors).toHaveProperty('exposed_percentage');
    }
  });

  it('rejects exposed_percentage > 1.0 with errors.exposed_percentage', () => {
    const result = validateInputs(validInputs({ exposed_percentage: 1.1 }));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors).toHaveProperty('exposed_percentage');
    }
  });

  it('rejects invalid seamAllowance (e.g. 0.4) with errors.seamAllowance', () => {
    const result = validateInputs(
      validInputs({ seamAllowance: 0.4 as unknown as 0.25 | 0.375 | 0.5 }),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors).toHaveProperty('seamAllowance');
    }
  });

  it('rejects hook_length > flap_length with errors.hook_length', () => {
    const result = validateInputs(
      validInputs({ hook_length: 5.0, flap_length: 3.0 }),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors).toHaveProperty('hook_length');
    }
  });

  it('rejects loop_length > flap_length with errors.loop_length', () => {
    const result = validateInputs(
      validInputs({ loop_length: 5.0, flap_length: 3.0 }),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors).toHaveProperty('loop_length');
    }
  });

  it('rejects closure_overlap > min(hook_length, loop_length) with errors.closure_overlap', () => {
    const result = validateInputs(
      validInputs({ hook_length: 3.0, loop_length: 4.0, closure_overlap: 5.0 }),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors).toHaveProperty('closure_overlap');
    }
  });

  // ── Single invalid field → only that field's key populated ─────────────────

  it('only errors.ease_width is set when only ease_width is invalid', () => {
    const result = validateInputs(validInputs({ ease_width: -1 }));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(Object.keys(result.errors)).toEqual(['ease_width']);
    }
  });

  it('only errors.exposed_percentage is set when only exposed_percentage is invalid', () => {
    const result = validateInputs(validInputs({ exposed_percentage: 0.1 }));
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(Object.keys(result.errors)).toEqual(['exposed_percentage']);
    }
  });

  // ── Multi-field failure ─────────────────────────────────────────────────────

  it('reports multiple errors simultaneously when multiple fields are invalid', () => {
    const result = validateInputs(
      validInputs({ ease_width: 2.0, ease_depth: -1 }),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors).toHaveProperty('ease_width');
      expect(result.errors).toHaveProperty('ease_depth');
    }
  });
});

describe('validateInputs — cells_deep / wrap_allowance', () => {
  const card = (o: Partial<MagPouchInputs> = {}) => validInputs({ construction: 'pleated_card', retention: 'velcro_dot', ...o });
  const errorsOf = (i: MagPouchInputs) => {
    const res = validateInputs(i);
    return res.ok ? {} : res.errors;
  };

  it('accepts 1 and 2 on the pleated card', () => {
    expect(validateInputs(card({ cells_deep: 1 }))).toEqual({ ok: true });
    expect(validateInputs(card({ cells_deep: 2 }))).toEqual({ ok: true });
    expect(validateInputs(card({ cells_deep: 2, wrap_allowance: 0.25 }))).toEqual({ ok: true });
  });

  it('rejects 0, 3 and a fraction', () => {
    for (const n of [0, 3, 1.5]) expect(errorsOf(card({ cells_deep: n }))).toHaveProperty('cells_deep');
  });

  it('rejects two-deep on the folded-T body', () => {
    expect(errorsOf(validInputs({ cells_deep: 2 }))).toHaveProperty('cells_deep');
  });

  it('bounds wrap_allowance to 1/4"..magazine thickness (ar15 preset thickness is the ceiling)', () => {
    expect(errorsOf(card({ cells_deep: 2, wrap_allowance: 0.2 }))).toHaveProperty('wrap_allowance');
    expect(errorsOf(card({ cells_deep: 2, wrap_allowance: 5 }))).toHaveProperty('wrap_allowance');
  });

  it('checks the DEFAULT wrap too: 1/2" is out of bounds on a 0.4" magazine', () => {
    const thin = { mode: 'custom' as const, width: 1.2, thickness: 0.4, height: 5, units: 'in' as const };
    expect(errorsOf(card({ magazine: thin, cells_deep: 2 }))).toHaveProperty('wrap_allowance');
    expect(validateInputs(card({ magazine: thin, cells_deep: 2, wrap_allowance: 0.3 }))).toEqual({ ok: true });
  });

  it('ignores wrap_allowance when the card is one deep', () => {
    expect(validateInputs(card({ wrap_allowance: 5 }))).toEqual({ ok: true });
  });

  it('bounds back_height_above_pouch to 0..12" on a two-deep card', () => {
    for (const v of [0, 12]) expect(validateInputs(card({ cells_deep: 2, back_height_above_pouch: v }))).toEqual({ ok: true });
    for (const v of [-1, 12.5]) expect(errorsOf(card({ cells_deep: 2, back_height_above_pouch: v }))).toHaveProperty('back_height_above_pouch');
  });

  it('ignores back_height_above_pouch when the card is one deep (the type guard still caps it)', () => {
    expect(validateInputs(card({ back_height_above_pouch: 50 }))).toEqual({ ok: true });
  });

  it('rejects cell_span on a two-deep card with its own message', () => {
    const e = errorsOf(card({ cells_deep: 2, cell_span: 3 }));
    expect(e).toHaveProperty('cell_span');
    expect(e['cell_span']).toContain('does not apply');
  });

  it('needs cradle bottoms two deep', () => {
    expect(errorsOf(card({ cells_deep: 2, bottom_style: 'pleat' }))).toHaveProperty('bottom_style');
    expect(validateInputs(card({ cells_deep: 2, bottom_style: 'cradle' }))).toEqual({ ok: true });
  });

  it('takes only bungee, Velcro-dot or no retention two deep', () => {
    for (const retention of ['flap_velcro', 'flap_snap', 'flap_fastex', 'kydex_wedge'] as const) {
      expect(errorsOf(card({ cells_deep: 2, retention }))).toHaveProperty('retention');
    }
    for (const retention of ['open_top_bungee', 'velcro_dot', 'none'] as const) {
      expect(validateInputs(card({ cells_deep: 2, retention }))).toEqual({ ok: true });
    }
  });
});
