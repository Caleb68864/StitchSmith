/**
 * Cut diagram: the sheet, the sector and every mark the steps talk about, as a
 * standalone SVG string. Sheet coordinates (origin bottom-left, y in from the
 * base edge) are flipped onto the SVG page so the base edge sits at the bottom.
 */
import { formatLength } from './format.js';
import type { Point2, TeepeeModel } from './types.js';

const rad = (d: number): number => (d * Math.PI) / 180;
const deg = (r: number): number => (r * 180) / Math.PI;

/** Rounded to 0.1, never "-0". */
function n(v: number): string {
  const r = Math.round(v * 10) / 10;
  return String(Object.is(r, -0) ? 0 : r);
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

const INK = '#222222';
const GREY = '#555555';
const RED = '#c0281c';

interface TextOpts {
  anchor?: 'start' | 'middle' | 'end';
  fill?: string;
  rotate?: number;
  size?: number;
}

export function cutDiagramSvg(model: TeepeeModel, options: { compact?: boolean } = {}): string {
  const compact = options.compact === true;
  const { cone, layout, door, jack, inputs } = model;
  const units = inputs.units;
  const big = (mm: number): string => formatLength(mm, units, 'big');

  const { sheetAlong, sheetAcross, apex, edgeA, edgeB } = layout;
  const side = Math.max(sheetAlong, sheetAcross);
  const m = side * (compact ? 0.03 : 0.17);
  const f = side / 34;
  const sw = (side / 400) * (compact ? 2 : 1);
  const R = cone.cutRadius;
  const theta = cone.cutAngle;
  const W = sheetAlong + 2 * m;
  const H = sheetAcross + 2 * m;

  const X = (x: number): number => m + x;
  const Y = (y: number): number => m + sheetAcross - y;
  const P = (p: Point2): string => `${n(X(p.x))} ${n(Y(p.y))}`;
  const at = (r: number, deg_: number): Point2 => ({
    x: apex.x + r * Math.cos(rad(deg_)),
    y: apex.y + r * Math.sin(rad(deg_)),
  });

  const dirB = 90 - theta / 2;
  const dirA = 90 + theta / 2;
  const large = theta > 180 ? 1 : 0;

  /**
   * Arc of radius r from edge B's direction to edge A's direction. Sheet space
   * runs B -> bisector -> A counter-clockwise; flipping y for the page keeps it
   * counter-clockwise on screen (right, over the top, to the left), and SVG
   * sweep-flag 0 is counter-clockwise. So sweep = 0, large-arc = 1 above 180°.
   */
  const arcPath = (r: number, withMove: boolean): string =>
    `${withMove ? `M ${P(at(r, dirB))} ` : ''}A ${n(r)} ${n(r)} 0 ${large} 0 ${P(at(r, dirA))}`;

  const text = (x: number, y: number, s: string, o: TextOpts = {}): string => {
    if (compact) return '';
    const rot = o.rotate ? ` transform="rotate(${n(o.rotate)} ${n(x)} ${n(y)})"` : '';
    return `<text x="${n(x)}" y="${n(y)}" font-size="${n(o.size ?? f)}" text-anchor="${o.anchor ?? 'middle'}" fill="${o.fill ?? GREY}" stroke="#ffffff" stroke-width="${n(f / 4)}" paint-order="stroke" font-family="sans-serif"${rot}>${esc(s)}</text>`;
  };
  /** Text at a sheet-space point, nudged by page-space dx/dy. */
  const textAt = (p: Point2, dx: number, dy: number, s: string, o: TextOpts = {}): string =>
    text(X(p.x) + dx, Y(p.y) + dy, s, o);

  const line = (a: Point2, b: Point2, extra: string): string =>
    `<line x1="${n(X(a.x))}" y1="${n(Y(a.y))}" x2="${n(X(b.x))}" y2="${n(Y(b.y))}" ${extra}/>`;

  const dash = `stroke-dasharray="${n(sw * 6)} ${n(sw * 4)}"`;
  const parts: string[] = [];
  const g = (part: string, body: string[]): void => {
    parts.push(`<g data-part="${part}">${body.join('')}</g>`);
  };

  // Sheet and seams
  g('sheet', [
    `<rect x="${n(m)}" y="${n(m)}" width="${n(sheetAlong)}" height="${n(sheetAcross)}" fill="none" stroke="#444444" stroke-width="${n(sw * 2)}"/>`,
  ]);
  if (layout.seams.length > 0) {
    g(
      'seams',
      layout.seams.map((s) =>
        s.axis === 'across'
          ? line({ x: s.offset, y: 0 }, { x: s.offset, y: sheetAcross }, `stroke="${GREY}" stroke-width="${n(sw)}" ${dash}`)
          : line({ x: 0, y: s.offset }, { x: sheetAlong, y: s.offset }, `stroke="${GREY}" stroke-width="${n(sw)}" ${dash}`),
      ),
    );
  }

  // Sector
  g('sector', [
    `<path d="M ${P(apex)} L ${P(edgeB)} ${arcPath(R, false)} Z" fill="#d9c49a" fill-opacity="0.5" stroke="#000000" stroke-width="${n(sw * 2)}" stroke-linejoin="round"/>`,
  ]);

  if (inputs.hem > 0) {
    g('hem', [
      `<path d="${arcPath(cone.slant, true)}" fill="none" stroke="${INK}" stroke-width="${n(sw)}" ${dash}/>`,
      textAt(at(cone.slant, 90), 0, f * 1.3, 'hem fold', { anchor: 'middle' }),
    ]);
  }
  if (inputs.apex_cut > 0) {
    g('apex-cut', [
      `<path d="${arcPath(inputs.apex_cut, true)}" fill="none" stroke="${INK}" stroke-width="${n(sw)}" ${dash}/>`,
    ]);
  }

  const overlapDeg = theta - cone.effectiveAngle;
  if (inputs.overlap > 0) {
    const dirO = dirA - overlapDeg;
    const end = at(R, dirO);
    g('overlap', [
      line(apex, end, `stroke="${INK}" stroke-width="${n(sw)}" ${dash}`),
      textAt(at(R * 0.85, dirO), f * 0.6, 0, 'overlap to here', { anchor: 'start' }),
    ]);
  }

  // Door tick marks across both straight edges
  {
    const d = door.topFromApex;
    const tick = (dir: number, anchor: 'start' | 'end'): string[] => {
      const c = at(d, dir);
      const nx = Math.cos(rad(dir + 90));
      const ny = Math.sin(rad(dir + 90));
      const half = f * 0.7;
      const inward = anchor === 'end' ? 1 : -1; // B (end) is CCW of its edge, A is CW
      return [
        line(
          { x: c.x - nx * half, y: c.y - ny * half },
          { x: c.x + nx * half, y: c.y + ny * half },
          `stroke="${INK}" stroke-width="${n(sw * 2)}"`,
        ),
        textAt({ x: c.x + inward * nx * f * 1.6, y: c.y + inward * ny * f * 1.6 }, 0, 0, 'door top', { anchor }),
      ];
    };
    g('door', [...tick(dirB, 'end'), ...tick(dirA, 'start')]);
  }

  // Stove jack
  if (jack && jack.sheetPoint) {
    const c = jack.sheetPoint;
    const phi = deg(Math.atan2(c.y - apex.y, c.x - apex.x));
    const cx = X(c.x);
    const cy = Y(c.y);
    const rot = -phi; // y is flipped on the page
    g('jack', [
      `<g transform="translate(${n(cx)} ${n(cy)}) rotate(${n(rot)})">` +
        `<rect x="${n(-jack.patchSize / 2)}" y="${n(-jack.patchSize / 2)}" width="${n(jack.patchSize)}" height="${n(jack.patchSize)}" fill="none" stroke="${RED}" stroke-width="${n(sw)}"/>` +
        `<ellipse cx="0" cy="0" rx="${n(jack.holeMajor / 2)}" ry="${n(jack.holeMinor / 2)}" fill="${RED}" fill-opacity="0.15" stroke="${RED}" stroke-width="${n(sw * 1.5)}"/>` +
        `</g>`,
      text(cx + jack.patchSize / 2 + f * 0.5, cy + f * 0.35, 'stove jack', { anchor: 'start', fill: RED }),
    ]);
  }

  // Centre
  {
    const cx = X(apex.x);
    const cy = Y(apex.y);
    const arm = f * 0.8;
    const below = apex.y > f * 3;
    g('apex', [
      `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(f * 0.28)}" fill="#000000"/>`,
      `<line x1="${n(cx - arm)}" y1="${n(cy)}" x2="${n(cx + arm)}" y2="${n(cy)}" stroke="#000000" stroke-width="${n(sw)}"/>`,
      `<line x1="${n(cx)}" y1="${n(cy - arm)}" x2="${n(cx)}" y2="${n(cy + arm)}" stroke="#000000" stroke-width="${n(sw)}"/>`,
      text(cx + f * 0.8, cy + (below ? f * 1.4 : -f * 0.6), 'centre', { anchor: 'start', fill: INK }),
    ]);
  }

  // Dimensions
  if (!compact) {
    const dims: string[] = [];
    const bottom = m + sheetAcross;
    dims.push(text(m + sheetAlong / 2, bottom + f * 1.4, `${big(sheetAlong)}`));
    dims.push(text(m * 0.45, m + sheetAcross / 2, `${big(sheetAcross)}`, { rotate: -90 }));
    const centreIn = apex.y > 0 ? `, ${big(apex.y)} in from the base edge` : '';
    dims.push(text(m + sheetAlong / 2, bottom + f * 2.8, `centre ${big(apex.x)} from the left corner${centreIn}`));
    if (theta > 180) {
      dims.push(text(X(edgeA.x), bottom + f * 4.2, `${big(edgeA.x)} from corner`, { anchor: 'start' }));
      dims.push(text(X(edgeB.x), bottom + f * 4.2, `${big(sheetAlong - edgeB.x)} from corner`, { anchor: 'end' }));
    }
    if (model.reverse) {
      dims.push(text(m + sheetAlong / 2, m * 0.5, 'minimum sheet', { fill: INK }));
    }
    // Bisector with the string radius and the sector angle
    const top = at(R, 90);
    dims.push(line(apex, top, `stroke="${GREY}" stroke-width="${n(sw)}" stroke-dasharray="${n(sw)} ${n(sw * 3)}"`));
    dims.push(textAt(at(R * 0.55, 90), f * 0.6, 0, `string R = ${big(R)}`, { anchor: 'start', fill: INK }));
    dims.push(textAt(at(Math.min(R * 0.22, f * 6), 90), -f * 0.6, 0, `${theta.toFixed(1)}°`, { anchor: 'end', fill: INK }));
    g('dims', dims);
  }

  // Leftover labels
  if (!compact) {
    const out: string[] = [];
    const minH = f * 3;
    const depth = layout.box.depth;
    for (const lo of model.leftovers) {
      const label = lo.label;
      const tw = label.length * f * 0.55;
      if (lo.id === 'far-strip') {
        if (sheetAcross - depth >= minH && tw <= sheetAlong) {
          out.push(text(X(sheetAlong / 2), Y((depth + sheetAcross) / 2) + f * 0.35, label));
        }
      } else if (lo.id === 'mouth-wedge') {
        const h = apex.y;
        const y = h * 0.4;
        const widthThere = lo.width * (1 - y / Math.max(h, 1e-9));
        if (h >= minH && widthThere >= tw) out.push(text(X(apex.x), Y(y) + f * 0.35, label));
      } else if (lo.id === 'corners') {
        const dx = (layout.box.width / 2) * 0.85;
        const y = depth - f * 1.4;
        if (lo.width >= minH && depth >= minH) {
          for (const sgn of [-1, 1]) {
            const x = apex.x + sgn * dx;
            if (x - tw / 2 >= 0 && x + tw / 2 <= sheetAlong) out.push(text(X(x), Y(y), label));
          }
        }
      } else if (lo.id === 'side-strips') {
        const wd = (sheetAlong - layout.box.width) / 2;
        if (wd >= tw && depth >= minH) {
          out.push(text(X(wd / 2), Y(depth / 2), label));
          out.push(text(X(sheetAlong - wd / 2), Y(depth / 2), label));
        }
      }
    }
    g('leftovers', out);
  }

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(W)} ${n(H)}" role="img" aria-label="Cut diagram">` +
    `<rect x="0" y="0" width="${n(W)}" height="${n(H)}" fill="#ffffff"/>` +
    parts.join('') +
    `</svg>`
  );
}
