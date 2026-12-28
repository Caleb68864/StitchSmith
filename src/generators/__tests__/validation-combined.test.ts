// @vitest-environment node
/**
 * Combined-extreme fuzz: the single-key fuzz cannot reach failures that need
 * several dimensions to be extreme together (zero-ish depth AND huge width).
 * Scale every numeric default at once; if validation accepts, build must not
 * throw and must return finite geometry.
 */
import { describe, expect, it } from 'vitest';
import { GENERATORS, assertFiniteGeometry, type AnyInputs } from './generators.table.js';

/** Discrete choices (Mag Pouch accepts only 0.25, 0.375 or 0.5): scaling them just trips validation and the build never runs. */
const DISCRETE = new Set(['seamAllowance']);
const SCALES: Record<string, number> = { same: 1, tiny: 0.001, small: 0.1, half: 0.5, double: 2, large: 10, huge: 100, zero: 0, negative: -1 };

for (const gen of GENERATORS) {
  describe(`combined extremes — ${gen.name}`, () => {
    for (const [sName, factor] of Object.entries(SCALES)) {
      it(`all numeric inputs x ${sName}`, () => {
        const inputs: AnyInputs = gen.defaults();
        for (const k of Object.keys(inputs)) if (typeof inputs[k] === 'number' && !DISCRETE.has(k)) inputs[k] = (inputs[k] as number) * factor;
        const label = `${gen.name} x${sName}`;
        let ok: boolean;
        try { ok = gen.validate(inputs).ok; } catch (e) { throw new Error(`${label}: validate threw ${(e as Error).message}`); }
        // The unscaled defaults must validate, or this whole file proves nothing for the generator.
        if (factor === 1) expect(ok, `${label}: defaults must validate`).toBe(true);
        if (!ok) return;
        let pieces;
        try { pieces = gen.build(inputs); } catch (e) { throw new Error(`${label}: build threw ${(e as Error).message}`); }
        if (pieces) assertFiniteGeometry(pieces, label);
      });
    }
  });
}
