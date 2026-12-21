// @vitest-environment node
/**
 * Export option hardening: NaN, zero, negative and absurd option values must
 * either produce sane output or throw a clear Error. They must never hang or
 * write NaN into the file.
 */
import { describe, it, expect } from 'vitest';
import { patternToTiledHtml, computeTiles, MAX_TILES } from '../exports/tiledHtml.js';
import { exportPatternToPdf } from '../exports/pdf.js';
import { patternToSvg } from '../exports/svg.js';
import { exportPatternToDxf } from '../exports/dxf.js';
import { buildPattern } from '../../../generators/mag-pouch/index.js';
import { makeDefaultMagPouchProject } from '../../../state/useMagPouchProject.js';

const pat = buildPattern(makeDefaultMagPouchProject().inputs as never).pattern;
const DEFAULTS = { paperWidthMm: 210, paperHeightMm: 297, marginMm: 10, overlapMm: 10, title: 't', defaultSeamAllowance: 0 };

describe('tiled html / pdf paper options', () => {
  it.each([
    ['NaN width', { paperWidthMm: NaN }],
    ['Infinity height', { paperHeightMm: Infinity }],
    ['zero paper', { paperWidthMm: 0, paperHeightMm: 0 }],
    ['negative paper', { paperWidthMm: -5 }],
    ['margins swallow the page', { marginMm: 200 }],
    ['NaN margin', { marginMm: NaN }],
    ['negative margin', { marginMm: -5 }],
  ])('tiled html rejects %s with a clear error', (_n, o) => {
    expect(() => patternToTiledHtml(pat, o)).toThrow(/Cannot tile the pattern/);
  });

  it('pdf rejects a page with no printable area', async () => {
    await expect(exportPatternToPdf(pat, { pageSizeMm: { width: 0, height: 0 } })).rejects.toThrow(/Cannot tile the pattern/);
  });

  it('pdf validates the page even when the pattern has no pieces', async () => {
    await expect(exportPatternToPdf({ ...pat, pieces: [] }, { pageSizeMm: { width: NaN, height: 297 } })).rejects.toThrow(/Cannot tile the pattern/);
  });

  it('negative overlap is treated as no overlap, NaN overlap is rejected', () => {
    const a = computeTiles(500, 500, { ...DEFAULTS, overlapMm: -50 });
    const b = computeTiles(500, 500, { ...DEFAULTS, overlapMm: 0 });
    expect(a.length).toBe(b.length);
    expect(() => computeTiles(500, 500, { ...DEFAULTS, overlapMm: NaN })).toThrow(/overlapMm/);
  });

  it('refuses a page count beyond the limit instead of hanging', () => {
    expect(() => computeTiles(1e7, 1e7, DEFAULTS)).toThrow(new RegExp(`limit ${MAX_TILES}`));
  });

  it('NaN pattern size is rejected', () => {
    expect(() => computeTiles(NaN, 100, DEFAULTS)).toThrow(/patternW/);
  });
});

describe('svg / dxf options', () => {
  it('svg ignores NaN and negative layout options', () => {
    for (const o of [{ margin: NaN }, { pieceGap: -1e9 }, { maxRowWidth: 0 }, { maxRowWidth: NaN }, { defaultSeamAllowance: NaN }, { defaultSeamAllowance: -50 }]) {
      const s = patternToSvg(pat, o);
      expect(s, JSON.stringify(o)).not.toMatch(/NaN|Infinity/);
    }
  });
  it('dxf clamps bezierSegments', () => {
    for (const n of [NaN, 0, -3, 1e9]) {
      const s = exportPatternToDxf(pat, { bezierSegments: n });
      expect(s, `bezierSegments ${n}`).not.toMatch(/NaN|Infinity/);
    }
  });
});
