import { describe, expect, it } from 'vitest';
import { cutDiagramSvg } from '../diagram.js';
import { computeTeepee, DEFAULT_TEEPEE_INPUTS } from '../model.js';
import type { TeepeeInputs, TeepeeModel } from '../types.js';

function build(overrides: Partial<TeepeeInputs> = {}): TeepeeModel {
  const r = computeTeepee({ ...DEFAULT_TEEPEE_INPUTS, ...overrides });
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  return r;
}

function parse(svg: string): Document {
  return new DOMParser().parseFromString(svg, 'image/svg+xml');
}

const has = (doc: Document, part: string): boolean => doc.querySelector(`[data-part="${part}"]`) !== null;

describe('cutDiagramSvg', () => {
  it('is well-formed SVG with the core parts', () => {
    const svg = cutDiagramSvg(build());
    expect(svg.startsWith('<svg')).toBe(true);
    const doc = parse(svg);
    expect(doc.querySelector('parsererror')).toBeNull();
    for (const p of ['sheet', 'sector', 'apex', 'door', 'dims']) expect(has(doc, p)).toBe(true);
    expect(doc.documentElement.getAttribute('role')).toBe('img');
    expect(doc.documentElement.getAttribute('aria-label')).toBe('Cut diagram');
  });

  it('labels the string radius', () => {
    expect(cutDiagramSvg(build())).toContain('string R = 10 ft');
  });

  it('shows hem, overlap, apex-cut, seams and jack only under their conditions', () => {
    const plain = parse(cutDiagramSvg(build({ overlap: 0 })));
    expect(has(parse(cutDiagramSvg(build())), 'overlap')).toBe(true);
    for (const p of ['hem', 'overlap', 'apex-cut', 'seams']) expect(has(plain, p)).toBe(false);
    expect(has(plain, 'jack')).toBe(true);

    const full = parse(
      cutDiagramSvg(build({ hem: 50.8, overlap: 152.4, apex_cut: 101.6, tarp_count: 2 })),
    );
    for (const p of ['hem', 'overlap', 'apex-cut', 'seams', 'jack']) expect(has(full, p)).toBe(true);

    // Stove against the centre line: the pipe leaves through the apex, no jack on the sheet.
    const apexExit = parse(cutDiagramSvg(build({ stove_offset: 0, pipe_diameter: 200 })));
    expect(has(apexExit, 'jack')).toBe(false);
  });

  it('draws one seam line for two joined tarps', () => {
    const doc = parse(cutDiagramSvg(build({ tarp_count: 2 })));
    expect(doc.querySelectorAll('[data-part="seams"] line')).toHaveLength(1);
  });

  it('labels the minimum sheet in reverse mode only', () => {
    const rev = build({ mode: 'reverse' });
    expect(rev.reverse).not.toBeNull();
    const svg = cutDiagramSvg(rev);
    expect(parse(svg).querySelector('parsererror')).toBeNull();
    expect(svg).toContain('minimum sheet');
    expect(cutDiagramSvg(build())).not.toContain('minimum sheet');
  });

  it('sets the large-arc flag above 180 degrees only', () => {
    const flags = (angle: number): string[] => {
      const d = parse(cutDiagramSvg(build({ sector_angle: angle })))
        .querySelector('[data-part="sector"] path')!
        .getAttribute('d')!;
      const m = d.match(/A [\d.]+ [\d.]+ 0 (\d) (\d) /);
      return [m![1], m![2]];
    };
    expect(flags(240)).toEqual(['1', '0']);
    expect(flags(150)).toEqual(['0', '0']);
  });

  it('draws the arc from edge B over the top to edge A', () => {
    for (const angle of [150, 180, 240]) {
      const model = build({ sector_angle: angle });
      const { layout, cone } = model;
      const side = Math.max(layout.sheetAlong, layout.sheetAcross);
      const m = side * 0.17;
      const flip = (p: { x: number; y: number }): [number, number] => [
        m + p.x,
        m + layout.sheetAcross - p.y,
      ];
      const d = parse(cutDiagramSvg(model)).querySelector('[data-part="sector"] path')!.getAttribute('d')!;
      const nums = d.match(/-?\d+(\.\d+)?/g)!.map(Number);
      // M ax ay L bx by A r r 0 large sweep ex ey Z
      const [, , bx, by, r, , , large, sweep, ex, ey] = nums;
      const b = flip(layout.edgeB);
      const a = flip(layout.edgeA);
      expect(bx).toBeCloseTo(b[0], 0);
      expect(by).toBeCloseTo(b[1], 0);
      expect(ex).toBeCloseTo(a[0], 0);
      expect(ey).toBeCloseTo(a[1], 0);
      expect(r).toBeCloseTo(cone.cutRadius, 0);
      expect(large).toBe(angle > 180 ? 1 : 0);
      expect(sweep).toBe(0);
      // Sweep 0 is counter-clockwise on screen (y down): B -> A passes the page-top point.
      // Check the arc's far point is the bisector top: centre = apex, top = apex.y + R in sheet space.
      const apex = flip(layout.apex);
      const topY = apex[1] - r;
      expect(topY).toBeLessThan(Math.min(by, ey) + 0.5 + (angle > 180 ? r : 0));
      // With sweep 0 and the given large flag the SVG centre solves back to the apex.
      const chord = Math.hypot(ex - bx, ey - by);
      const h = Math.sqrt(Math.max(0, r * r - (chord / 2) ** 2));
      const mx = (bx + ex) / 2;
      const my = (by + ey) / 2;
      // unit normal pointing up the page (towards smaller y)
      const nx = -(ey - by) / (chord || 1);
      const ny = (ex - bx) / (chord || 1);
      const up = ny < 0 ? 1 : -1;
      // large arc: centre is on the far side of the chord from the arc's bulge
      const cands = [
        [mx + nx * h * up, my + ny * h * up],
        [mx - nx * h * up, my - ny * h * up],
      ];
      const close = cands.some(([cx, cy]) => Math.abs(cx - apex[0]) < 1 && Math.abs(cy - apex[1]) < 1);
      expect(close).toBe(true);
    }
  });

  it('has only finite numbers across angles', () => {
    for (const angle of [120, 180, 181, 240, 330]) {
      const svg = cutDiagramSvg(build({ sector_angle: angle, hem: 50.8, overlap: 152.4, apex_cut: 101.6 }));
      expect(svg).not.toMatch(/NaN|Infinity|undefined/);
      const doc = parse(svg);
      expect(doc.querySelector('parsererror')).toBeNull();
      for (const el of Array.from(doc.querySelectorAll('*'))) {
        for (const attr of ['x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'width', 'height']) {
          const v = el.getAttribute(attr);
          if (v !== null) expect(Number.isFinite(Number(v))).toBe(true);
        }
      }
    }
  });

  it('uses metric units when asked', () => {
    expect(cutDiagramSvg(build({ units: 'm' }))).toContain('string R = 3.05 m');
  });
  describe('compact', () => {
    const model = build({ hem: 50.8, apex_cut: 101.6 });
    const doc = parse(cutDiagramSvg(model, { compact: true }));

    it('is a text-free thumbnail with the drawing parts', () => {
      expect(doc.querySelector('parsererror')).toBeNull();
      expect(doc.querySelectorAll('text').length).toBe(0);
      for (const p of ['sheet', 'sector', 'apex', 'door']) expect(has(doc, p)).toBe(true);
      expect(has(doc, 'jack')).toBe(true);
      for (const p of ['dims', 'leftovers']) expect(has(doc, p)).toBe(false);
    });

    it('has no NaN and a tighter viewBox than the full diagram', () => {
      const svg = cutDiagramSvg(model, { compact: true });
      expect(svg).not.toMatch(/NaN|Infinity|undefined/);
      const vb = (d: Document): number[] => d.documentElement.getAttribute('viewBox')!.split(' ').map(Number);
      const small = vb(doc);
      const full = vb(parse(cutDiagramSvg(model)));
      expect(small[2]).toBeLessThan(full[2]);
      expect(small[3]).toBeLessThan(full[3]);
    });
  });
});
