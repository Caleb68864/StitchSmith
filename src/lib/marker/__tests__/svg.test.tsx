import { describe, expect, it } from 'vitest';
import { makeRectOutline } from '../../pattern-engine/geometry/paths.js';
import type { Piece } from '../../pattern-engine/graph/Piece.js';
import { planMarker, type MaterialMarker, type MarkerPlan, type MarkerSource } from '../plan.js';
import { markerToSvg } from '../svg.js';
import { buyReportCsv, buyReportText } from '../report.js';

function piece(id: string, w: number, h: number, extra: Partial<Piece> = {}): Piece {
  return { id, name: id, mirror: false, quantity: 1, materialId: 'cordura-500', paths: [makeRectOutline(`${id}-o`, w, h)], annotations: [], ...extra };
}
function source(...pieces: Piece[]): MarkerSource { return { sourceId: 's', label: 'Source', pieces }; }
function plan(sources: MarkerSource[], options: Parameters<typeof planMarker>[1] = { widthMm: 1000 }): MarkerPlan {
  const result = planMarker(sources, options);
  if (!result.ok) throw new Error(result.error);
  return result.plan;
}
function parse(svg: string): Document { return new DOMParser().parseFromString(svg, 'image/svg+xml'); }
const examplePieces = [piece('P1', 600, 400), piece('P2', 400, 400), piece('P3', 1000, 200)];

describe('marker SVG and buy report', () => {
  it('test_01_well_formed: renders true-scale well-formed SVG', () => {
    const marker = plan([source(...examplePieces)]).materials[0];
    const doc = parse(markerToSvg(marker));
    expect(doc.querySelector('parsererror')).toBeNull();
    expect(doc.documentElement.getAttribute('width')).toBe('1000mm');
    expect(doc.documentElement.getAttribute('viewBox')).toBe('0 0 1000 612');
    expect(doc.documentElement.getAttribute('height')).toBe('612mm');
  });
  it('test_02_one_group_per_piece: identifies every placed piece', () => {
    const doc = parse(markerToSvg(plan([source(...examplePieces)]).materials[0]));
    expect([...doc.querySelectorAll('g.piece')].map((g) => g.getAttribute('data-key'))).toEqual(['s/P1#1', 's/P2#1', 's/P3#1']);
  });
  it('test_03_pieces_inside_the_cloth: centers placement within the fabric', () => {
    const marker = plan([source(...examplePieces)]).materials[0];
    const doc = parse(markerToSvg(marker));
    for (const placement of marker.nest.placements) {
      const group = [...doc.querySelectorAll('g.piece')].find((g) => g.getAttribute('data-key') === placement.key)!;
      const transform = group.getAttribute('transform')!;
      const [, cx, cy] = transform.match(/translate\(([-\d.]+) ([-\d.]+)\)/)!;
      // NestPlacement dimensions are the rotated footprint; MarkerItem dimensions are unrotated.
      expect(Number(cx) - placement.wMm / 2).toBeGreaterThanOrEqual(0);
      expect(Number(cy) - placement.hMm / 2).toBeGreaterThanOrEqual(0);
      expect(Number(cx) + placement.wMm / 2).toBeLessThanOrEqual(1000);
      expect(Number(cy) + placement.hMm / 2).toBeLessThanOrEqual(600);
    }
  });
  it('test_04_rotated_piece_is_drawn_true: rotates original piece dimensions', () => {
    const marker = plan([source(piece('P1', 600, 400, { annotations: [{ kind: 'grain', angle: 0 }] }), ...examplePieces.slice(1))]).materials[0];
    const group = [...parse(markerToSvg(marker)).querySelectorAll('g.piece')].find((g) => g.getAttribute('data-key') === 's/P1#1')!;
    expect(group.getAttribute('transform')).toContain('rotate(-90)');
    expect(group.querySelector('rect.cut')?.getAttribute('width')).toBe('600');
    expect(group.querySelector('rect.cut')?.getAttribute('height')).toBe('400');
    expect(marker.nest.placements.find((p) => p.key === 's/P1#1')).toMatchObject({ wMm: 400, hMm: 600 });
  });
  it('test_05_grain_and_nap_marks: draws grain and directional nap marks', () => {
    const items = [piece('P1', 600, 400, { annotations: [{ kind: 'grain', angle: 0 }] }), ...examplePieces.slice(1)];
    const marker = plan([source(...items)]).materials[0];
    expect(parse(markerToSvg(marker)).querySelectorAll('path.grain')).toHaveLength(1);
    const nap = plan([source(...items)], { widthMm: 1000, napMaterialIds: ['cordura-500'] }).materials[0];
    const doc = parse(markerToSvg(nap));
    expect(doc.querySelectorAll('g.piece path.nap')).toHaveLength(3);
    expect(doc.querySelectorAll('path.grain')).toHaveLength(1);
  });
  it('test_06_escaping: escapes names and keys in XML', () => {
    const marker = plan([source(piece('p', 100, 100, { name: 'A<B & "C">' }))]).materials[0];
    const svg = markerToSvg(marker);
    const doc = parse(svg);
    expect(doc.querySelector('parsererror')).toBeNull();
    expect(doc.querySelector('g.piece text')?.textContent).toBe('A<B & "C">');
    expect(svg).toContain('A&lt;B &amp; &quot;C&quot;&gt;');
  });
  it('test_07_caption: reports marker dimensions and utilisation', () => {
    const marker = plan([source(...examplePieces)]).materials[0];
    expect(parse(markerToSvg(marker)).querySelector('text.caption')?.textContent).toBe('cordura-500 | 1000 mm wide | 0.60 m (0.66 yd) | utilisation 100%');
  });
  it('test_08_empty_marker: emits a compact empty marker', () => {
    const original = plan([source(piece('p', 20, 20))]).materials[0];
    const marker: MaterialMarker = { ...original, items: [], nest: { ...original.nest, placements: [], lengthMm: 0 }, lengthMm: 0, lengthM: 0, lengthYd: 0, buyYd: 0, utilisation: 0 };
    const doc = parse(markerToSvg(marker));
    expect(doc.querySelector('parsererror')).toBeNull();
    expect(doc.querySelector('text.caption')?.textContent).toBe('cordura-500 | nothing to cut');
    expect(doc.documentElement.getAttribute('viewBox')).toBe('0 0 1000 20');
  });
  it('test_09_csv: writes fabric and strip rows with RFC quoting', () => {
    const strips = plan([source(piece('web', 25, 300, { quantity: 2, materialId: 'webbing-25' }))]).strips;
    const value = plan([source(...examplePieces, piece('web', 25, 300, { quantity: 2, materialId: 'webbing-25' }))]);
    const csv = buyReportCsv({ ...value, strips });
    expect(csv.split('\r\n')).toEqual([
      'Material,Type,Width (mm),Length (m),Length (yd),Buy (yd),Utilisation (%)',
      'cordura-500,fabric,1000,0.600,0.656,0.750,100.0',
      'webbing-25,strip,25,0.600,0.656,0.750,',
    ]);
    const commaId = plan([source(piece('comma', 25, 300, { materialId: 'a,b' }))]);
    expect(buyReportCsv(commaId)).toContain('"a,b",strip,25,0.300,0.328,0.375,');
  });
  it('test_10_text: includes buys, warnings, and bounding-box note', () => {
    const sourcePieces = [...examplePieces, piece('web', 25, 300, { quantity: 2, materialId: 'webbing-25' }), piece('nap', 1200, 300, { materialId: 'velvet' })];
    const value = plan([source(...sourcePieces)], { widthMm: 1000, napMaterialIds: ['velvet'] });
    const text = buyReportText(value);
    expect(text.split('\n')[0]).toBe('Fabric to buy');
    expect(text).toContain('cordura-500: 1000 mm wide, 0.60 m (0.66 yd), buy 0.750 yd, utilisation 100%');
    expect(text).toContain('webbing-25 25 mm strip: 0.60 m (0.66 yd), buy 0.750 yd');
    expect(text.split('\n').some((line) => line.startsWith('WARNING: '))).toBe(true);
    expect(text.split('\n').at(-1)).toBe('Utilisation is by bounding box; pieces are packed as rectangles.');
  });
});
