/** Standard tarps and reverse plans (tarps, strips, gores). */
import { coneFromSector, maxCutRadius, sectorBox, type ConeAllowances } from './cone.js';
import { joinSheets } from './layout.js';
import {
  MM_PER_FT,
  MM_PER_IN,
  type GorePlan,
  type ReversePlan,
  type StripPlan,
  type TarpOption,
  type TarpSize,
} from './types.js';

const rad = (d: number): number => (d * Math.PI) / 180;

const US_SIZES: Array<[number, number]> = [
  [5, 7], [6, 8], [8, 10], [10, 10], [10, 12], [10, 14], [10, 20], [12, 16], [12, 20],
  [12, 24], [15, 20], [16, 20], [16, 24], [20, 20], [20, 30], [20, 40], [30, 40], [40, 60],
];
const METRIC_SIZES: Array<[number, number]> = [
  [2, 3], [3, 3], [3, 4], [4, 4], [4, 5], [4, 6], [5, 5], [5, 6], [6, 8],
];

export const STANDARD_TARPS: TarpSize[] = [
  ...US_SIZES.map(([w, l]): TarpSize => ({
    id: `us-${w}x${l}`,
    label: `${w} × ${l} ft`,
    system: 'us',
    width: w * MM_PER_FT,
    length: l * MM_PER_FT,
  })),
  ...METRIC_SIZES.map(([w, l]): TarpSize => ({
    id: `m-${w}x${l}`,
    label: `${w} × ${l} m`,
    system: 'metric',
    width: w * 1000,
    length: l * 1000,
  })),
];

const FIT_EPS = 1e-6;
const MAX_STRIPS = 200;

function byAreaThenId(a: TarpOption, b: TarpOption): number {
  return a.area - b.area || a.count - b.count || (a.tarp.id < b.tarp.id ? -1 : a.tarp.id > b.tarp.id ? 1 : 0)
    || ((a.joinEdge ?? '') < (b.joinEdge ?? '') ? -1 : (a.joinEdge ?? '') > (b.joinEdge ?? '') ? 1 : 0);
}

function ceilToInch(v: number): number {
  return Math.ceil(v / MM_PER_IN - 1e-9) * MM_PER_IN;
}

/** Outline samples of the sector in box coordinates (x across the base edge, y in from it). */
function outline(R: number, theta: number, width: number): Array<Array<[number, number]>> {
  const apexX = width / 2;
  const apexY = theta <= 180 ? 0 : R * Math.abs(Math.cos(rad(theta / 2)));
  const a0 = 90 - theta / 2;
  const a1 = 90 + theta / 2;
  const at = (dir: number, r: number): [number, number] => [
    apexX + r * Math.cos(rad(dir)),
    apexY + r * Math.sin(rad(dir)),
  ];
  // Three chains (two straight edges, the arc): a strip edge is cut where it crosses a chain, not only at the samples.
  const chains: Array<Array<[number, number]>> = [];
  for (const dir of [a0, a1]) {
    const chain: Array<[number, number]> = [];
    for (let i = 0; i <= 200; i++) chain.push(at(dir, (R * i) / 200));
    chains.push(chain);
  }
  const arc: Array<[number, number]> = [];
  const steps = Math.ceil((a1 - a0) / 0.25);
  for (let i = 0; i <= steps; i++) arc.push(at(a0 + Math.min(a1 - a0, i * 0.25), R));
  chains.push(arc);
  return chains;
}

function stripPlan(
  direction: 'along' | 'across',
  chains: Array<Array<[number, number]>>,
  span: number,
  sa: number,
  fabricWidth: number,
): StripPlan | null {
  const pitch = fabricWidth - 2 * sa;
  const n = Math.max(1, Math.ceil((span - 2 * sa) / pitch));
  // Sewing hundreds of strips is not a plan; this also bounds the work.
  if (!(n <= MAX_STRIPS)) return null;
  const bandIdx = direction === 'along' ? 1 : 0;
  const otherIdx = 1 - bandIdx;
  const lengths: number[] = [];
  for (let k = 0; k < n; k++) {
    const lo = k * pitch;
    const hi = Math.min(lo + fabricWidth, span);
    let min = Infinity;
    let max = -Infinity;
    const take = (v: number) => { min = Math.min(min, v); max = Math.max(max, v); };
    for (const chain of chains) {
      for (let j = 0; j < chain.length; j++) {
        const p = chain[j];
        if (p[bandIdx] >= lo - 1e-9 && p[bandIdx] <= hi + 1e-9) take(p[otherIdx]);
        const q = chain[j + 1];
        if (!q) continue;
        // The exact point where the strip's edge crosses this piece of outline.
        for (const edge of [lo, hi]) {
          if ((p[bandIdx] - edge) * (q[bandIdx] - edge) < 0) {
            const t = (edge - p[bandIdx]) / (q[bandIdx] - p[bandIdx]);
            take(p[otherIdx] + t * (q[otherIdx] - p[otherIdx]));
          }
        }
      }
    }
    if (max >= min) lengths.push(ceilToInch(max - min + 2 * sa));
  }
  return {
    count: lengths.length,
    direction,
    lengths,
    totalLength: lengths.reduce((s, v) => s + v, 0),
  };
}

function gorePlan(R: number, theta: number, sa: number, fabricWidth: number): GorePlan | null {
  for (let count = 1; count <= 72; count++) {
    const apexAngle = theta / count;
    // A gore wider than a half circle is as wide as its full diameter.
    const hemChord = 2 * R * Math.sin(rad(Math.min(apexAngle, 180) / 2));
    const cutWidth = hemChord + 2 * sa;
    if (cutWidth <= fabricWidth) {
      const perRow = Math.max(1, Math.floor((2 * fabricWidth) / cutWidth - 1));
      return {
        count,
        apexAngle,
        hemChord,
        cutWidth,
        cutLength: R,
        perRow,
        totalLength: Math.ceil(count / perRow) * R,
      };
    }
  }
  return null;
}

export function planReverse(
  cutRadius: number,
  cutAngle: number,
  a: ConeAllowances,
  seamAllowance: number,
  fabricWidth: number,
): ReversePlan {
  const box = sectorBox(cutRadius, cutAngle);
  const minTarp = { short: Math.min(box.width, box.depth), long: Math.max(box.width, box.depth) };

  const single: TarpOption[] = [];
  let nearTarp: TarpSize | null = null;
  let nearRadius = -Infinity;
  for (const tarp of STANDARD_TARPS) {
    const max = maxCutRadius(tarp.length, tarp.width, cutAngle).radius;
    if (max >= cutRadius - FIT_EPS) {
      single.push({
        tarp, count: 1, joinEdge: null,
        sheetShort: tarp.width, sheetLong: tarp.length,
        maxCutRadius: max, spareRadius: max - cutRadius, area: tarp.width * tarp.length,
      });
    } else if (max > nearRadius) {
      nearTarp = tarp;
      nearRadius = max;
    }
  }
  single.sort(byAreaThenId);
  const nearCone = nearTarp ? coneFromSector(nearRadius, cutAngle, a) : null;

  const fitsAlone = new Set(single.map((o) => o.tarp.id));
  const joined: TarpOption[] = [];
  for (const tarp of STANDARD_TARPS) {
    if (fitsAlone.has(tarp.id)) continue;
    for (const count of [2, 3]) {
      for (const joinEdge of ['long', 'short'] as const) {
        // A square tarp's long and short edges are the same join.
        if (joinEdge === 'short' && tarp.width === tarp.length) continue;
        const sheet = joinSheets(tarp.width, tarp.length, count, joinEdge, seamAllowance);
        const max = maxCutRadius(sheet.long, sheet.short, cutAngle).radius;
        if (max >= cutRadius - FIT_EPS) {
          joined.push({
            tarp, count, joinEdge,
            sheetShort: sheet.short, sheetLong: sheet.long,
            maxCutRadius: max, spareRadius: max - cutRadius,
            area: count * tarp.width * tarp.length,
          });
        }
      }
    }
  }
  joined.sort(byAreaThenId);

  let strips: StripPlan | null = null;
  if (fabricWidth > 2 * seamAllowance) {
    const chains = outline(cutRadius, cutAngle, box.width);
    const along = stripPlan('along', chains, box.depth, seamAllowance, fabricWidth);
    const across = stripPlan('across', chains, box.width, seamAllowance, fabricWidth);
    strips = !across ? along : !along ? across : across.totalLength < along.totalLength ? across : along;
  }

  return {
    minTarp,
    singleTarps: single.slice(0, 3),
    nearMiss: nearTarp && nearCone ? { tarp: nearTarp, cone: nearCone } : null,
    joinedTarps: joined.slice(0, 3),
    strips,
    gores: gorePlan(cutRadius, cutAngle, seamAllowance, fabricWidth),
  };
}
