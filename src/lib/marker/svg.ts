import { escapeHtml } from '../../utils/escapeHtml.js';
import type { MaterialMarker, MarkerItem } from './plan.js';

function fmt(n: number, places = 2): string {
  return n.toFixed(places).replace(/\.?0+$/, '');
}

function labelFor(item: MarkerItem, counts: Map<string, number>): string {
  const raw = counts.get(item.pieceId)! > 1 ? `${item.pieceName} #${item.instance}` : item.pieceName;
  const maxWidth = Math.max(item.wMm, item.hMm) * 0.9;
  const maxChars = Math.floor(maxWidth / 2);
  if (raw.length <= maxChars) return raw;
  if (maxChars < 3) return '';
  return `${raw.slice(0, maxChars - 1)}…`;
}

function arrowPath(cls: 'grain' | 'nap', height: number): string {
  const half = Math.max(0, Math.min(height * 0.3, 30));
  const x = 0;
  const y1 = -half;
  const y2 = half;
  const head = (y: number, direction: number) => `M ${x} ${y} l -2 ${-direction * 4} m 2 ${direction * 4} l 2 ${-direction * 4}`;
  const d = cls === 'grain'
    ? `M 0 ${y1} L 0 ${y2} ${head(y2, 1)} M 0 ${y2} L 0 ${y1} ${head(y1, -1)}`
    : `M 0 ${y1} L 0 ${y2} ${head(y2, 1)}`;
  return `<path class="${cls}" d="${d}" fill="none" stroke="#374151" stroke-width="0.5"/>`;
}

export function markerToSvg(marker: MaterialMarker, options: { title?: string } = {}): string {
  const width = fmt(marker.widthMm);
  if (marker.nest.placements.length === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="20mm" viewBox="0 0 ${width} 20"><title>${escapeHtml(options.title ?? marker.materialId)}</title><text class="caption" x="0" y="12">${escapeHtml(marker.materialId)} | nothing to cut</text></svg>`;
  }
  const length = fmt(marker.lengthMm);
  const long = marker.lengthMm > 5000;
  const interval = long ? 500 : 100;
  const counts = new Map<string, number>();
  for (const item of marker.items) counts.set(item.pieceId, (counts.get(item.pieceId) ?? 0) + 1);
  const byKey = new Map(marker.items.map((item) => [item.key, item]));
  const itemOrder = new Map(marker.items.map((item, index) => [item.key, index]));
  const placementSvg = [...marker.nest.placements].sort((a, b) => (itemOrder.get(a.key) ?? Number.MAX_SAFE_INTEGER) - (itemOrder.get(b.key) ?? Number.MAX_SAFE_INTEGER)).map((p) => {
    const item = byKey.get(p.key);
    if (!item) return '';
    const cx = p.xMm + p.wMm / 2;
    const cy = p.yMm + p.hMm / 2;
    const name = labelFor(item, counts);
    const grain = item.grainAngleDeg === null ? '' : arrowPath('grain', p.hMm);
    const nap = item.nap ? arrowPath('nap', p.hMm) : '';
    const text = name ? `<g transform="rotate(${p.rotationDeg})"><text x="0" y="1.5" text-anchor="middle" font-size="4" font-family="sans-serif">${escapeHtml(name)}</text></g>` : '';
    return `<g class="piece" data-key="${escapeHtml(p.key)}" transform="translate(${fmt(cx)} ${fmt(cy)}) rotate(-${fmt(p.rotationDeg)})"><rect class="cut" x="${fmt(-item.wMm / 2)}" y="${fmt(-item.hMm / 2)}" width="${fmt(item.wMm)}" height="${fmt(item.hMm)}" fill="none" stroke="#000000" stroke-width="0.5"/>${grain}${nap}${text}</g>`;
  }).join('');
  const ticks: string[] = [];
  for (let y = 0; y <= marker.lengthMm; y += interval) ticks.push(`<g class="ruler"><path d="M 0 ${fmt(y)} h 5" stroke="#000000" stroke-width="0.5"/><text x="7" y="${fmt(y + 3)}" font-size="4" font-family="sans-serif">${fmt(y)}</text></g>`);
  const caption = `${marker.materialId} | ${width} mm wide | ${marker.lengthM.toFixed(2)} m (${marker.lengthYd.toFixed(2)} yd) | utilisation ${(marker.utilisation * 100).toFixed(0)}%`;
  const viewHeight = marker.lengthMm + 12;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${fmt(viewHeight)}mm" viewBox="0 0 ${width} ${fmt(viewHeight)}"><title>${escapeHtml(options.title ?? marker.materialId)}</title><rect class="fabric" x="0" y="0" width="${width}" height="${length}" fill="none" stroke="#000000" stroke-width="0.5"/>${ticks.join('')}${placementSvg}<text class="caption" x="0" y="${fmt(marker.lengthMm + 10)}" font-size="4" font-family="sans-serif">${escapeHtml(caption)}</text></svg>`;
}
