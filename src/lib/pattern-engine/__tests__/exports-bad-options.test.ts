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

  it('pdf rejects a finite page size whose point size overflows, instead of writing a PDF with no pages', async () => {
    await expect(exportPatternToPdf(pat, { pageSizeMm: { width: 1e308, height: 297 } })).rejects.toThrow(/page size/i);
  });

  it('pdf validates the page even when the pattern has no pieces', async () => {
    await expect(exportPatternToPdf({ ...pat, pieces: [] }, { pageSizeMm: { width: NaN, height: 297 } })).rejects.toThrow(/Cannot tile the pattern/);
  });

  it('negative overlap is treated as no overlap (tile positions step by the unoverlapped size), NaN overlap is rejected', () => {
    const a = computeTiles(500, 500, { ...DEFAULTS, overlapMm: -50 });
    const b = computeTiles(500, 500, { ...DEFAULTS, overlapMm: 0 });
    expect(a.map((t) => [t.viewX, t.viewY])).toEqual(b.map((t) => [t.viewX, t.viewY]));
    expect(a.length).toBeGreaterThan(1);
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
    // The Mag Pouch has no bezier edges, so graft one onto a copy to reach the sampling loop.
    const first = pat.pieces[0];
    const e0 = first.paths[0].edges[0];
    const curved = { kind: 'bezier', start: e0.start, cp1: { x: e0.start.x, y: e0.start.y + 10 }, cp2: { x: e0.end.x, y: e0.end.y + 10 }, end: e0.end } as never;
    const withCurve = { ...pat, pieces: [{ ...first, paths: [{ ...first.paths[0], edges: [curved, ...first.paths[0].edges.slice(1)] }, ...first.paths.slice(1)] }, ...pat.pieces.slice(1)] } as typeof pat;
    const sizeAt = (n: number) => exportPatternToDxf(withCurve, { bezierSegments: n }).length;
    for (const n of [NaN, 0, -3, 1e9]) {
      const s = exportPatternToDxf(withCurve, { bezierSegments: n });
      expect(s, `bezierSegments ${n}`).not.toMatch(/NaN|Infinity/);
    }
    // A sane count adds segments; an absurd one is clamped, not honoured.
    expect(sizeAt(32)).toBeGreaterThan(sizeAt(1));
    expect(sizeAt(1e9)).toBeLessThan(sizeAt(32) * 100);
  });
});
